<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $sql = file_get_contents(database_path('schema/dt_web.sql'));
        foreach (['voucher', 'don_hang_voucher'] as $table) {
            if (Schema::hasTable($table)) {
                continue;
            }
            if (! preg_match("/CREATE TABLE $table \([^;]+;/", $sql, $matches)) {
                throw new RuntimeException("Thiếu định nghĩa bảng $table.");
            }
            DB::unprepared($matches[0]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('don_hang_voucher');
        Schema::dropIfExists('voucher');
    }
};
