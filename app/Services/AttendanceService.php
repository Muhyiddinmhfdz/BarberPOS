<?php

namespace App\Services;

use App\Models\Attendance;
use App\Models\Barber;
use App\Models\BarberFace;
use App\Models\Outlet;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Absensi kapster: daftar wajah, cocokkan wajah dari tablet, cek lokasi GPS, catat masuk/pulang.
 *
 * Wajah dikenali di browser (face-api) menjadi vektor 128 angka; pencocokan dilakukan DI SERVER
 * terhadap wajah terdaftar di outlet aktif, jadi tablet tidak bisa memilih kapster sendiri.
 */
class AttendanceService
{
    /** Jarak vektor maksimum agar dianggap orang yang sama (face-api: < 0,6 umum; dibuat lebih ketat). */
    public const MATCH_THRESHOLD = 0.5;

    /** Bila dua kapster berbeda sama-sama mirip dengan selisih sekecil ini → dianggap ragu, ditolak. */
    public const AMBIGUOUS_MARGIN = 0.04;

    /** Akurasi GPS yang ditoleransi (meter) di atas radius outlet. */
    public const MAX_ACCURACY_BONUS = 50;

    /** Jam masuk boleh dicatat pulang paling lambat hari berikutnya (shift lewat tengah malam). */
    private const OPEN_DAYS = 1;

    /**
     * Ganti semua sampel wajah kapster.
     *
     * @param  list<list<float>>  $descriptors
     */
    public function enroll(Barber $barber, array $descriptors, User $by): int
    {
        return DB::transaction(function () use ($barber, $descriptors, $by) {
            BarberFace::where('barber_id', $barber->id)->delete();
            foreach ($descriptors as $descriptor) {
                (new BarberFace)->forceFill([
                    'barber_id' => $barber->id,
                    'descriptor' => array_map('floatval', $descriptor),
                    'consent_at' => now(),
                    'enrolled_by' => $by->id,
                ])->save();
            }

            return count($descriptors);
        });
    }

    /**
     * Kapster aktif yang wajahnya paling mirip.
     *
     * @param  list<float>  $descriptor
     * @return array{barber: Barber, distance: float}
     *
     * @throws ValidationException
     */
    public function match(array $descriptor): array
    {
        $best = [];
        BarberFace::query()->whereHas('barber', fn ($q) => $q->where('is_active', true))
            ->get(['id', 'barber_id', 'descriptor'])
            ->each(function (BarberFace $face) use ($descriptor, &$best) {
                $d = self::distance($descriptor, $face->descriptor);
                if (! isset($best[$face->barber_id]) || $d < $best[$face->barber_id]) {
                    $best[$face->barber_id] = $d;
                }
            });

        if (! $best) {
            throw ValidationException::withMessages(['face' => 'Belum ada wajah kapster yang terdaftar. Daftarkan wajah di menu Kapster.']);
        }

        asort($best);
        $ids = array_keys($best);
        $first = $best[$ids[0]];
        $second = isset($ids[1]) ? $best[$ids[1]] : INF;

        if ($first > self::MATCH_THRESHOLD) {
            throw ValidationException::withMessages(['face' => 'Wajah tidak dikenali. Pastikan wajah terlihat jelas, atau daftarkan ulang wajah kapster.']);
        }
        if ($second - $first < self::AMBIGUOUS_MARGIN) {
            throw ValidationException::withMessages(['face' => 'Wajah mirip dengan lebih dari satu kapster. Coba lagi dengan wajah lurus ke kamera.']);
        }

        return ['barber' => Barber::findOrFail($ids[0]), 'distance' => round($first, 4)];
    }

    /**
     * Jarak (meter) posisi tablet dari titik outlet; ditolak bila di luar radius.
     *
     * @throws ValidationException
     */
    public function checkLocation(Outlet $outlet, float $lat, float $lng, float $accuracy): int
    {
        $outletLat = $outlet->setting('attendance_lat');
        $outletLng = $outlet->setting('attendance_lng');
        if ($outletLat === null || $outletLng === null) {
            throw ValidationException::withMessages(['location' => 'Lokasi outlet untuk absensi belum diatur. Owner: atur di menu Setting → Absensi.']);
        }

        $radius = (int) $outlet->setting('attendance_radius');
        $distance = (int) round(self::meters((float) $outletLat, (float) $outletLng, $lat, $lng));
        if ($distance > $radius + min($accuracy, self::MAX_ACCURACY_BONUS)) {
            throw ValidationException::withMessages([
                'location' => "Tablet berada {$distance} m dari outlet (maksimal {$radius} m). Absen hanya bisa dilakukan di outlet.",
            ]);
        }

        return $distance;
    }

    /**
     * Catat absen masuk / pulang.
     *
     * @param  array{mode: string, descriptor: list<float>, photo: string, latitude: float, longitude: float, accuracy: float}  $data
     * @return array{attendance: Attendance, barber: Barber, mode: string}
     */
    public function record(Outlet $outlet, array $data, User $by): array
    {
        $distance = $this->checkLocation($outlet, (float) $data['latitude'], (float) $data['longitude'], (float) $data['accuracy']);
        ['barber' => $barber, 'distance' => $score] = $this->match($data['descriptor']);

        $now = now();
        $today = $now->copy()->setTimezone(config('pos.timezone'))->toDateString();
        $time = fn (?Carbon $at) => $at?->copy()->setTimezone(config('pos.timezone'))->format('H:i');
        $photo = $this->storePhoto($outlet, $data['photo']);

        try {
            $attendance = DB::transaction(function () use ($barber, $data, $today, $now, $distance, $score, $photo, $by, $time) {
                $p = $data['mode'] === 'in' ? 'check_in' : 'check_out';
                $fields = [
                    "{$p}_at" => $now,
                    "{$p}_photo" => $photo,
                    "{$p}_distance" => $distance,
                    "{$p}_accuracy" => (int) round($data['accuracy']),
                    "{$p}_score" => $score,
                    "{$p}_by" => $by->id,
                ];

                if ($data['mode'] === 'in') {
                    $existing = Attendance::where('barber_id', $barber->id)->whereDate('work_date', $today)->lockForUpdate()->first();
                    if ($existing) {
                        throw new HttpException(409, "{$barber->name} sudah absen masuk hari ini pukul {$time($existing->check_in_at)}.");
                    }

                    return tap((new Attendance)->forceFill(['barber_id' => $barber->id, 'barber_name' => $barber->name, 'work_date' => $today, ...$fields]))->save();
                }

                // Pulang: absen masuk terakhir yang belum ditutup (hari ini, atau kemarin untuk shift malam).
                $open = Attendance::where('barber_id', $barber->id)
                    ->whereDate('work_date', '>=', Carbon::parse($today)->subDays(self::OPEN_DAYS)->toDateString())
                    ->orderByDesc('work_date')->lockForUpdate()->first();
                if (! $open) {
                    throw new HttpException(409, "{$barber->name} belum absen masuk hari ini.");
                }
                if ($open->check_out_at) {
                    throw new HttpException(409, "{$barber->name} sudah absen pulang pukul {$time($open->check_out_at)}.");
                }

                return tap($open->forceFill($fields))->save();
            });
        } catch (\Throwable $e) {
            Storage::disk('local')->delete($photo); // foto tidak dipakai bila gagal
            throw $e;
        }

        return ['attendance' => $attendance, 'barber' => $barber, 'mode' => $data['mode']];
    }

    /** Hapus catatan absensi beserta foto buktinya. */
    public function delete(Attendance $attendance): void
    {
        $photos = array_filter([$attendance->check_in_photo, $attendance->check_out_photo]);
        $attendance->delete();
        Storage::disk('local')->delete($photos);
    }

    /** Selfie bukti (data URL JPEG, sudah divalidasi request) → disk privat. */
    private function storePhoto(Outlet $outlet, string $dataUrl): string
    {
        $binary = base64_decode(substr($dataUrl, strpos($dataUrl, ',') + 1), true);
        $info = $binary === false ? false : @getimagesizefromstring($binary);
        if (! $info || $info[2] !== IMAGETYPE_JPEG || $info[0] > 1280 || $info[1] > 1280) {
            throw ValidationException::withMessages(['photo' => 'Foto dari kamera tidak valid. Coba lagi.']);
        }

        $path = 'attendance/'.$outlet->id.'/'.now()->format('Y-m').'/'.Str::uuid().'.jpg';
        Storage::disk('local')->put($path, $binary);

        return $path;
    }

    /** Jarak Euclidean antar dua vektor wajah. */
    public static function distance(array $a, array $b): float
    {
        if (count($a) !== count($b)) {
            return INF;
        }
        $sum = 0.0;
        foreach ($a as $i => $v) {
            $sum += ((float) $v - (float) $b[$i]) ** 2;
        }

        return sqrt($sum);
    }

    /** Jarak dua titik GPS dalam meter (haversine). */
    public static function meters(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $r = 6371000;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $h = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return 2 * $r * asin(min(1, sqrt($h)));
    }
}
