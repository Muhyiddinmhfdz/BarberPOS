<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/*
| cash_at: kapan uang keluar/masuk laci (null = bukan dari kas). Sebelumnya dipakai created_at, sehingga
| catatan bank yang diubah ke Kas tidak terhitung di sesi kas yang sedang berjalan.
| cash_sessions.uuid: kas yang dibuka saat offline, agar tidak dobel saat dikirim ulang.
*/
return new class extends Migration
{
    public function up(): void
    {
        foreach (['expenses' => 'paid_from', 'incomes' => 'received_to'] as $name => $source) {
            Schema::table($name, function (Blueprint $table) {
                $table->timestamp('cash_at')->nullable();
                $table->index(['outlet_id', 'cash_at']);
            });
            DB::table($name)->where($source, 'cash_drawer')->update(['cash_at' => DB::raw('created_at')]);
        }

        Schema::table('cash_sessions', function (Blueprint $table) {
            $table->uuid('uuid')->nullable()->after('outlet_id');
            $table->unique(['outlet_id', 'uuid']);
        });
    }

    public function down(): void
    {
        Schema::table('cash_sessions', function (Blueprint $table) {
            $table->dropUnique(['outlet_id', 'uuid']);
            $table->dropColumn('uuid');
        });

        foreach (['expenses', 'incomes'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->dropIndex(['outlet_id', 'cash_at']);
                $table->dropColumn('cash_at');
            });
        }
    }
};
