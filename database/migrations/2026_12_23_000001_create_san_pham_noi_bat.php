<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // A fresh installation already loaded the table from dt_web.sql.
        if (Schema::hasTable('san_pham_noi_bat')) {
            return;
        }

        DB::statement(<<<'SQL'
CREATE TABLE san_pham_noi_bat (
    ma_noi_bat BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_quy_cach BIGINT UNSIGNED NOT NULL,
    thu_tu INT UNSIGNED NOT NULL DEFAULT 0,
    hien_thi TINYINT NOT NULL DEFAULT 1 CHECK (hien_thi IN (0, 1)),
    UNIQUE KEY uq_noi_bat_quy_cach (ma_quy_cach),
    INDEX idx_noi_bat_hien_thi (hien_thi, thu_tu),
    CONSTRAINT fk_noi_bat_quy_cach FOREIGN KEY (ma_quy_cach)
        REFERENCES quy_cach(ma_quy_cach) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;
SQL);
    }

    public function down(): void
    {
        Schema::dropIfExists('san_pham_noi_bat');
    }
};
