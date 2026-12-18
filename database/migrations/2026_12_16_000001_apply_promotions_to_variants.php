<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('quy_cach_khuyen_mai')) {
            Schema::create('quy_cach_khuyen_mai', function (Blueprint $table) {
                $table->foreignId('ma_quy_cach')->constrained('quy_cach', 'ma_quy_cach')->cascadeOnDelete();
                $table->foreignId('ma_khuyen_mai')->constrained('khuyen_mai', 'ma_khuyen_mai');
                $table->primary(['ma_quy_cach', 'ma_khuyen_mai']);
            });
        }

        if (Schema::hasTable('san_pham_khuyen_mai')) {
            $legacyAssignments = DB::table('san_pham_khuyen_mai as spkm')
                ->join('quy_cach as qc', 'qc.ma_san_pham', '=', 'spkm.ma_san_pham')
                ->leftJoin('quy_cach_khuyen_mai as qckm', function ($join) {
                    $join->on('qckm.ma_quy_cach', '=', 'qc.ma_quy_cach')
                        ->on('qckm.ma_khuyen_mai', '=', 'spkm.ma_khuyen_mai');
                })
                ->whereNull('qckm.ma_quy_cach')
                ->select('qc.ma_quy_cach', 'spkm.ma_khuyen_mai');

            DB::table('quy_cach_khuyen_mai')->insertUsing(['ma_quy_cach', 'ma_khuyen_mai'], $legacyAssignments);
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('quy_cach_khuyen_mai') && DB::table('quy_cach_khuyen_mai')->exists()) {
            throw new RuntimeException('Cần sao lưu và chuyển dữ liệu khuyến mãi trước khi hoàn tác.');
        }

        Schema::dropIfExists('quy_cach_khuyen_mai');
    }
};
