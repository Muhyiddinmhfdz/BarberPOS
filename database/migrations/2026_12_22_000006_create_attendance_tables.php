<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
| Absensi kapster dengan pengenalan wajah di tablet outlet + kunci lokasi GPS.
| barber_faces: "sidik wajah" (vektor 128 angka dari face-api di browser) per kapster, beberapa sampel.
|               Foto aslinya tidak disimpan; consent_at = kapster sudah setuju data wajahnya dipakai.
| attendances : satu baris per kapster per hari (tanggal lokal outlet): jam masuk & pulang,
|               selfie bukti (disk privat), jarak dari outlet, dan skor kecocokan wajah.
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('barber_faces', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outlet_id')->constrained()->restrictOnDelete();
            $table->foreignId('barber_id')->constrained()->cascadeOnDelete();
            $table->json('descriptor');
            $table->timestamp('consent_at');
            $table->foreignId('enrolled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['outlet_id', 'barber_id']);
        });

        Schema::create('attendances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outlet_id')->constrained()->restrictOnDelete();
            $table->foreignId('barber_id')->constrained()->restrictOnDelete();
            $table->string('barber_name', 100);
            $table->date('work_date');
            foreach (['check_in', 'check_out'] as $p) {
                $table->timestamp("{$p}_at")->nullable();
                $table->string("{$p}_photo", 255)->nullable();
                $table->unsignedInteger("{$p}_distance")->nullable();   // meter dari titik outlet
                $table->unsignedInteger("{$p}_accuracy")->nullable();   // akurasi GPS (meter)
                $table->decimal("{$p}_score", 5, 4)->nullable();        // jarak vektor wajah (makin kecil makin mirip)
                $table->foreignId("{$p}_by")->nullable()->constrained('users')->nullOnDelete(); // akun tablet
            }
            $table->timestamps();
            $table->unique(['barber_id', 'work_date']);
            $table->index(['outlet_id', 'work_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attendances');
        Schema::dropIfExists('barber_faces');
    }
};
