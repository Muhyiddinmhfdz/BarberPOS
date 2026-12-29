<?php

namespace App\Http\Controllers\Attendance;

use App\Http\Controllers\Controller;
use App\Http\Requests\Attendance\ScanRequest;
use App\Models\Attendance;
use App\Models\BarberFace;
use App\Services\AttendanceService;
use App\Services\CurrentOutletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/** Mode absen di tablet outlet: kapster scan wajah untuk absen masuk / pulang. */
class AttendanceKioskController extends Controller
{
    public function __construct(private CurrentOutletService $currentOutlet, private AttendanceService $attendance) {}

    public function show(): Response
    {
        $outlet = $this->currentOutlet->get();

        return Inertia::render('Attendance/Kiosk', [
            'location' => [
                'lat' => ($lat = $outlet->setting('attendance_lat')) === null ? null : (float) $lat,
                'lng' => ($lng = $outlet->setting('attendance_lng')) === null ? null : (float) $lng,
                'radius' => (int) $outlet->setting('attendance_radius'),
            ],
            'enrolled' => BarberFace::query()->whereHas('barber', fn ($q) => $q->where('is_active', true))->distinct()->count('barber_id'),
            'today' => $this->todayList(),
            'serverTime' => now()->toIso8601String(),
        ]);
    }

    public function scan(ScanRequest $request): JsonResponse
    {
        try {
            ['attendance' => $a, 'barber' => $barber, 'mode' => $mode] = $this->attendance->record($this->currentOutlet->get(), $request->validated(), $request->user());
            $at = ($mode === 'in' ? $a->check_in_at : $a->check_out_at)->copy()->setTimezone(config('pos.timezone'))->format('H:i');

            return response()->json([
                'message' => $mode === 'in' ? "Selamat bekerja, {$barber->name}! Absen masuk pukul {$at}." : "Terima kasih, {$barber->name}! Absen pulang pukul {$at}.",
                'data' => ['barber' => $barber->name, 'mode' => $mode, 'time' => $at, 'minutes' => $a->minutesWorked()],
                'today' => $this->todayList(),
            ], $mode === 'in' ? 201 : 200);
        } catch (ValidationException|HttpExceptionInterface $e) {
            throw $e;
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'Absen gagal disimpan. Silakan coba lagi.'], 500);
        }
    }

    /** @return list<array<string, mixed>> absensi hari ini (tampil di samping kamera) */
    private function todayList(): array
    {
        $tz = config('pos.timezone');

        return Attendance::whereDate('work_date', now($tz)->toDateString())->orderByDesc('updated_at')->limit(30)->get()
            ->map(fn (Attendance $a) => [
                'id' => $a->id,
                'barber' => $a->barber_name,
                'in' => $a->check_in_at?->copy()->setTimezone($tz)->format('H:i'),
                'out' => $a->check_out_at?->copy()->setTimezone($tz)->format('H:i'),
            ])->all();
    }
}
