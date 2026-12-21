<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/*
| Master "Kas & Bank": akun bisa berjenis kas (tunai laci, tanpa nomor rekening) atau bank.
| for_sales     = boleh jadi tujuan metode bayar penjualan (QRIS / transfer);
| for_purchases = boleh dipilih sebagai sumber dana pembelian & pengeluaran.
| Setiap outlet otomatis mendapat satu akun "Kas" bila belum ada.
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('bank_accounts', function (Blueprint $table) {
            $table->string('type', 10)->default('bank')->after('outlet_id'); // bank | cash
            $table->boolean('for_sales')->default(true)->after('account_holder');
            $table->boolean('for_purchases')->default(true)->after('for_sales');
            $table->string('account_number', 30)->nullable()->change();
            $table->string('account_holder', 100)->nullable()->change();
        });

        foreach (DB::table('outlets')->pluck('id') as $outletId) {
            $exists = DB::table('bank_accounts')->where('outlet_id', $outletId)->where('type', 'cash')->whereNull('deleted_at')->exists();
            if (! $exists) {
                DB::table('bank_accounts')->insert([
                    'outlet_id' => $outletId, 'type' => 'cash', 'bank_name' => 'Kas', 'account_number' => null, 'account_holder' => null,
                    'for_sales' => true, 'for_purchases' => true, 'is_active' => true, 'created_at' => now(), 'updated_at' => now(),
                ]);
            }
        }
    }

    public function down(): void
    {
        DB::table('bank_accounts')->where('type', 'cash')->whereNotExists(fn ($q) => $q->from('payment_methods')->whereColumn('payment_methods.bank_account_id', 'bank_accounts.id'))->delete();
        Schema::table('bank_accounts', fn (Blueprint $table) => $table->dropColumn(['type', 'for_sales', 'for_purchases']));
    }
};
