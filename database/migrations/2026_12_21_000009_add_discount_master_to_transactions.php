<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Diskon transaksi & item sekarang dipilih dari master diskon.
 * ID disimpan untuk laporan, nama disalin (snapshot) agar struk lama tetap sama
 * walau master diskonnya diubah atau dihapus.
 */
return new class extends Migration
{
    public function up(): void
    {
        foreach (['transactions' => 'customer_name', 'transaction_items' => 'subtotal'] as $table => $after) {
            Schema::table($table, function (Blueprint $table) use ($after) {
                $table->foreignId('discount_id')->nullable()->after($after)->constrained()->nullOnDelete();
                $table->string('discount_name', 100)->nullable()->after('discount_id');
            });
        }
    }

    public function down(): void
    {
        foreach (['transactions', 'transaction_items'] as $table) {
            Schema::table($table, function (Blueprint $table) {
                $table->dropConstrainedForeignId('discount_id');
                $table->dropColumn('discount_name');
            });
        }
    }
};
