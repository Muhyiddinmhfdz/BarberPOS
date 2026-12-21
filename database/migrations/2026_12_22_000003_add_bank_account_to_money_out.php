<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
| Sumber dana "di luar kas" dipecah menjadi rekening bank (dipilih) atau uang owner.
| bank_label = salinan "BCA 1234567890" saat dicatat (tetap terbaca walau rekening diubah/dihapus).
| Data lama bernilai 'other' dibiarkan (tampil sebagai "Di luar kas").
*/
return new class extends Migration
{
    public function up(): void
    {
        foreach (['expenses', 'purchase_payments'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->foreignId('bank_account_id')->nullable()->after('paid_from')->constrained()->nullOnDelete();
                $table->string('bank_label', 150)->nullable()->after('bank_account_id');
            });
        }
    }

    public function down(): void
    {
        foreach (['expenses', 'purchase_payments'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->dropConstrainedForeignId('bank_account_id');
                $table->dropColumn('bank_label');
            });
        }
    }
};
