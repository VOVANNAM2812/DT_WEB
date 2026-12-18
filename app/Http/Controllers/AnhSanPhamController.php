<?php

namespace App\Http\Controllers;

use App\Models\AnhQuyCach;
use App\Models\QuyCach;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

class AnhSanPhamController extends Controller
{
    private const MAX_BATCH_BYTES = 35 * 1024 * 1024;

    public function store(Request $request, QuyCach $quyCach): JsonResponse
    {
        $data = $request->validate([
            'anh' => ['required', 'array', 'min:1', 'max:10'],
            'anh.*' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $totalBytes = array_sum(array_map(fn (UploadedFile $file) => $file->getSize(), $data['anh']));
        if ($totalBytes > self::MAX_BATCH_BYTES) {
            throw ValidationException::withMessages(['anh' => 'Tổng dung lượng ảnh mỗi lần tải lên tối đa 35 MiB.']);
        }

        $disk = Storage::disk('public');
        $paths = [];

        try {
            $images = DB::transaction(function () use ($data, $quyCach, $disk, &$paths) {
                $images = [];
                foreach ($data['anh'] as $file) {
                    $path = $disk->putFile('variants/'.$quyCach->getKey(), $file);
                    if ($path === false) {
                        throw new RuntimeException('Không lưu được ảnh sản phẩm.');
                    }

                    $paths[] = $path;
                    $images[] = $quyCach->anhs()->create(['duong_dan_anh' => $path]);
                }

                return $images;
            });
        } catch (Throwable $error) {
            $disk->delete($paths);

            throw $error;
        }

        return response()->json($images, 201);
    }

    public function destroy(QuyCach $quyCach, AnhQuyCach $anh): Response
    {
        abort_unless((int) $anh->ma_quy_cach === $quyCach->getKey(), 404);
        $path = $anh->duong_dan_anh;
        $anh->delete();

        if (str_starts_with($path, 'variants/'.$quyCach->getKey().'/')) {
            if (! Storage::disk('public')->delete($path)) {
                report(new RuntimeException('Không dọn được ảnh sản phẩm sau khi gỡ ảnh.'));
            }
        }

        return response()->noContent();
    }
}
