<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
| Pembayaran komisi kapster:
| - commission_payments: satu pembayaran ke satu kapster untuk satu periode, bisa dibatalkan;
| - commission_payment_items: komisi tiap baris transaksi yang ikut dibayar. Nilainya bisa negatif:
|   potongan untuk transaksi yang di-void setelah komisinya dibayar.
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('commission_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outlet_id')->constrained()->restrictOnDelete();
            $table->foreignId('barber_id')->constrained()->restrictOnDelete();
            $table->string('barber_name', 100);
            $table->date('period_from');
            $table->date('period_to');
            $table->unsignedBigInteger('amount');
            $table->date('paid_on');
            $table->string('paid_from', 20);
            $table->foreignId('bank_account_id')->nullable()->constrained()->nullOnDelete();
            $table->string('bank_label', 200)->nullable();
            $table->string('notes', 500)->nullable();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->timestamp('voided_at')->nullable();
            $table->foreignId('voided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('void_reason', 500)->nullable();
            $table->timestamps();
            $table->index(['outlet_id', 'paid_on']);
            $table->index(['outlet_id', 'barber_id']);
        });

        Schema::create('commission_payment_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('commission_payment_id')->constrained()->cascadeOnDelete();
            $table->foreignId('transaction_item_id')->constrained()->restrictOnDelete();
            $table->bigInteger('amount');
            $table->unique(['commission_payment_id', 'transaction_item_id'], 'commission_payment_items_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('commission_payment_items');
        Schema::dropIfExists('commission_payments');
    }
};
