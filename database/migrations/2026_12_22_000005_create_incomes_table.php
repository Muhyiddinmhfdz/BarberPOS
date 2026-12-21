<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
| Pemasukan di luar penjualan POS: modal / setoran owner (bukan laba) atau pendapatan lain (masuk laba rugi).
| Uang masuk ke salah satu akun Kas & Bank: received_to = cash_drawer (akun kas → menambah kas laci) | bank.
| bank_label = salinan nama akun saat dicatat.
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('incomes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outlet_id')->constrained()->restrictOnDelete();
            $table->date('received_on');
            $table->string('kind', 20);                              // capital | other
            $table->unsignedBigInteger('amount');
            $table->string('description', 255);
            $table->string('received_to', 20);                       // cash_drawer | bank
            $table->foreignId('bank_account_id')->nullable()->constrained()->nullOnDelete();
            $table->string('bank_label', 150)->nullable();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->timestamps();
            $table->softDeletes();
            $table->index(['outlet_id', 'received_on']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('incomes');
    }
};
