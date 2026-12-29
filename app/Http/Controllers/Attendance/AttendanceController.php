<?php

namespace App\Http\Controllers\Attendance;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Barber;
use App\Models\BarberFace;
use App\Services\AttendanceService;
use App\Services\CurrentOutletService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

/** Rekap absensi kapster outlet aktif (owner & admin): daftar, foto bukti, hapus catatan yang salah. */
class AttendanceController extends Controller
{
    private const PER_PAGE = [10, 20, 50, 100];

    private const SORTABLE = ['work_date', 'barber_name', 'check_in_at', 'check_out_at'];

    public function index(Request $request): Response
    {
        $tz = config('pos.timezone');
        $today = now($tz)->toDateString();
        $sort = in_array($request->query('sort'), self::SORTABLE, true) ? $request->query('sort') : 'work_date';
        $direction = $request->has('sort') ? ($request->query('direction') === 'asc' ? 'asc' : 'desc') : 'desc';
        $date = fn (string $key) => ($v = $request->query($key)) && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) && Carbon::hasFormat($v, 'Y-m-d') ? $v : null;

        $filters = [
            'search' => mb_substr(trim((string) $request->query('search', '')), 0, 100),
            'status' => in_array($request->query('status'), ['open', 'done'], true) ? $request->query('status') : null,
            'from' => $date('from'),
            'to' => $date('to'),
            'barber' => ctype_digit((string) $request->query('barber')) ? (int) $request->query('barber') : null,
            'sort' => $sort,
            'direction' => $direction,
            'per_page' => in_array((int) $request->query('per_page'), self::PER_PAGE, true) ? (int) $request->query('per_page') : 20,
            'trashed' => false,
        ];

        $items = Attendance::query()
            ->when($filters['search'] !== '', fn (Builder $q) => $q->where('barber_name', 'like', '%'.addcslashes($filters['search'], '%_\\').'%'))
            ->when($filters['status'] === 'open', fn (Builder $q) => $q->whereNull('check_out_at'))
            ->when($filters['status'] === 'done', fn (Builder $q) => $q->whereNotNull('check_out_at'))
            ->when($filters['from'], fn (Builder $q, $v) => $q->whereDate('work_date', '>=', $v))
            ->when($filters['to'], fn (Builder $q, $v) => $q->whereDate('work_date', '<=', $v))
            ->when($filters['barber'], fn (Builder $q, $v) => $q->where('barber_id', $v))
            ->orderBy($sort, $direction)->orderBy('id', $direction)
            ->paginate($filters['per_page'])->onEachSide(1)->withQueryString()
            ->through(fn (Attendance $a) => $this->row($a));

        $activeBarbers = Barber::where('is_active', true)->count();
        $present = Attendance::whereDate('work_date', $today)->count();
        $enrolled = BarberFace::query()->whereHas('barber', fn ($q) => $q->where('is_active', true))->distinct()->count('barber_id');

        return Inertia::render('Attendance/Index', [
            'items' => $items,
            'filters' => $filters,
            'perPageOptions' => self::PER_PAGE,
            'stats' => [
                ['label' => 'Hadir hari ini', 'value' => "{$present} / {$activeBarbers}", 'tone' => 'emerald', 'hint' => 'Kapster aktif'],
                ['label' => 'Belum absen pulang', 'value' => (string) Attendance::whereDate('work_date', $today)->whereNull('check_out_at')->count(), 'tone' => 'amber', 'hint' => 'Hari ini'],
                ['label' => 'Wajah terdaftar', 'value' => "{$enrolled} / {$activeBarbers}", 'tone' => 'sky', 'hint' => 'Daftarkan di menu Kapster'],
            ],
            'openCount' => Attendance::whereNull('check_out_at')->count(),
            'options' => [
                'barbers' => Barber::withTrashed()->orderBy('name')->get(['id', 'name'])->map(fn (Barber $b) => ['value' => (string) $b->id, 'label' => $b->name]),
            ],
            'today' => $today,
            'locationSet' => app(CurrentOutletService::class)->get()->setting('attendance_lat') !== null,
        ]);
    }

    /** Selfie bukti absen (disk privat, hanya owner & admin outlet ini). */
    public function photo(Attendance $attendance, string $type): StreamedResponse
    {
        $path = $type === 'in' ? $attendance->check_in_photo : $attendance->check_out_photo;
        abort_unless($path && Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path, null, ['Cache-Control' => 'private, max-age=3600']);
    }

    public function destroy(Attendance $attendance, AttendanceService $service): JsonResponse
    {
        try {
            $service->delete($attendance);

            return response()->json(['message' => "Absensi {$attendance->barber_name} tanggal {$attendance->work_date->locale('id')->translatedFormat('j F Y')} dihapus."]);
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'Absensi gagal dihapus. Silakan coba lagi.'], 500);
        }
    }

    /** @return array<string, mixed> */
    private function row(Attendance $a): array
    {
        $tz = config('pos.timezone');
        $side = fn (string $p) => $a->{"{$p}_at"} ? [
            'time' => $a->{"{$p}_at"}->copy()->setTimezone($tz)->format('H:i'),
            'at' => $a->{"{$p}_at"}->toIso8601String(),
            'distance' => $a->{"{$p}_distance"},
            'accuracy' => $a->{"{$p}_accuracy"},
            'photo' => $a->{"{$p}_photo"} ? route('attendances.photo', [$a->id, $p === 'check_in' ? 'in' : 'out']) : null,
        ] : null;

        return [
            'id' => $a->id,
            'work_date' => $a->work_date->toDateString(),
            'barber' => $a->barber_name,
            'name' => $a->barber_name,
            'in' => $side('check_in'),
            'out' => $side('check_out'),
            'minutes' => $a->minutesWorked(),
        ];
    }
}
