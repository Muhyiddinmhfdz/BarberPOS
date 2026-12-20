<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('outlet_user', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outlet_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('role', 20)->default('cashier'); // App\Enums\OutletRole
            $table->boolean('is_active')->default(true);
            // Dipakai untuk memilih "outlet terakhir" otomatis saat login.
            $table->timestamp('last_selected_at', 6)->nullable();
            $table->timestamps();

            // Satu user hanya punya satu membership per outlet.
            $table->unique(['outlet_id', 'user_id']);
            // Query "outlet apa saja yang bisa diakses user ini".
            $table->index(['user_id', 'is_active']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('outlet_user');
    }
};
