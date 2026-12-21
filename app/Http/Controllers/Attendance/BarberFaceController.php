<?php

namespace App\Http\Controllers\Attendance;

use App\Http\Controllers\Controller;
use App\Http\Requests\Attendance\EnrollFaceRequest;
use App\Models\Barber;
use App\Models\BarberFace;
use App\Services\AttendanceService;
use Illuminate\Http\JsonResponse;
use Throwable;

/** Daftar / hapus wajah kapster untuk absensi (owner & admin). */
class BarberFaceController extends Controller
{
    public function store(EnrollFaceRequest $request, Barber $barber, AttendanceService $service): JsonResponse
    {
        try {
            $count = $service->enroll($barber, $request->validated('descriptors'), $request->user());

            return response()->json(['message' => "Wajah {$barber->name} terdaftar ({$count} sampel).", 'data' => ['id' => $barber->id, 'face_samples' => $count]]);
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'Wajah gagal disimpan. Silakan coba lagi.'], 500);
        }
    }

    public function destroy(Barber $barber): JsonResponse
    {
        try {
            BarberFace::where('barber_id', $barber->id)->delete();

            return response()->json(['message' => "Data wajah {$barber->name} dihapus.", 'data' => ['id' => $barber->id, 'face_samples' => 0]]);
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'Data wajah gagal dihapus. Silakan coba lagi.'], 500);
        }
    }
}
