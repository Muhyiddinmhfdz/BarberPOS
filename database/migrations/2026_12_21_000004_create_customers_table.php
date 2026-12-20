<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outlet_id')->constrained()->restrictOnDelete();
            $table->string('name', 100);
            $table->string('phone', 30)->nullable();
            $table->string('email')->nullable();
            $table->boolean('is_member')->default(false);
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['outlet_id', 'phone']);   // cari pelanggan dari nomor HP di kasir
            $table->index(['outlet_id', 'name']);
            $table->index(['outlet_id', 'is_member']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customers');
    }
};
