<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const TABLES = [
        'danh_muc', 'san_pham', 'quy_cach', 'san_pham_danh_muc',
        'anh_quy_cach', 'san_pham_noi_bat', 'banner', 'khuyen_mai', 'quy_cach_khuyen_mai',
        'khach_hang', 'danh_gia_san_pham', 'xac_thuc_otp', 'quan_tri_vien',
        'don_hang', 'chi_tiet_don_hang', 'voucher', 'don_hang_voucher',
    ];

    public function up(): void
    {
        if (DB::connection()->getDriverName() !== 'mysql') {
            throw new RuntimeException('Schema DT WEB cần MySQL/MariaDB. Cấu hình DB_CONNECTION=mysql trong .env.');
        }

        // This branch installs the new schema into an empty development database.
        // Check old table names too, before executing any non-transactional DDL.
        foreach ([...self::TABLES, 'san_pham_khuyen_mai', 'anh_san_pham', 'nhom_san_pham'] as $table) {
            if (Schema::hasTable($table)) {
                throw new RuntimeException("Bảng {$table} đã tồn tại. Chọn database phát triển trống cho schema mới; dữ liệu cũ không bị thay đổi.");
            }
        }

        $sql = file_get_contents(database_path('schema/dt_web.sql'));
        $created = [];

        try {
            foreach (explode(';', $sql) as $statement) {
                if (trim($statement) === '') {
                    continue;
                }

                DB::unprepared($statement);

                if (preg_match('/CREATE\s+TABLE\s+(\w+)/i', $statement, $match)) {
                    $created[] = $match[1];
                }
            }
        } catch (Throwable $exception) {
            // Roll back only tables successfully created by this invocation.
            foreach (array_reverse($created) as $table) {
                Schema::dropIfExists($table);
            }

            throw $exception;
        }
    }

    public function down(): void
    {
        foreach (array_reverse(self::TABLES) as $table) {
            Schema::dropIfExists($table);
        }
    }
};
