<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
| Mode offline POS.
|
| catalog_snapshots: salinan katalog (harga, diskon, komisi) yang pernah dikirim ke perangkat kasir.
| Transaksi offline cukup menyebut versi katalognya, lalu server menghitung dengan harga saat itu,
| jadi totalnya sama dengan struk pelanggan dan harga tetap tidak bisa dimanipulasi dari browser.
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('catalog_snapshots', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outlet_id')->constrained()->cascadeOnDelete();
            $table->string('version', 64);                          // sha256 isi katalog
            $table->json('payload');
            $table->timestamps();

            $table->unique(['outlet_id', 'version']);
        });

        Schema::table('transactions', function (Blueprint $table) {
            $table->string('offline_number', 40)->nullable()->after('number'); // nomor di struk yang dicetak saat offline
            $table->timestamp('synced_at')->nullable()->after('paid_at');
            $table->foreignId('synced_by')->nullable()->after('synced_at')->constrained('users')->nullOnDelete();
            $table->json('sync_notes')->nullable()->after('synced_by');        // selisih saat sync (stok, harga, kas)

            $table->index(['outlet_id', 'offline_number']);
        });

        Schema::table('customers', function (Blueprint $table) {
            $table->uuid('uuid')->nullable()->after('outlet_id');   // dari perangkat, pelanggan baru yang dibuat saat offline

            $table->unique(['outlet_id', 'uuid']);
        });
    }

    public function down(): void
    {
        Schema::table('customers', function (Blueprint $table) {
            $table->dropUnique(['outlet_id', 'uuid']);
            $table->dropColumn('uuid');
        });

        Schema::table('transactions', function (Blueprint $table) {
            $table->dropIndex(['outlet_id', 'offline_number']);
            $table->dropConstrainedForeignId('synced_by');
            $table->dropColumn(['offline_number', 'synced_at', 'sync_notes']);
        });

        Schema::dropIfExists('catalog_snapshots');
    }
};
