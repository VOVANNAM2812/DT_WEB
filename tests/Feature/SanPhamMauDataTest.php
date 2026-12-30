<?php

namespace Tests\Feature;

use Tests\TestCase;

class SanPhamMauDataTest extends TestCase
{
    public function test_catalogue_has_valid_products_and_categories(): void
    {
        $data = json_decode(file_get_contents(database_path('data/san_pham_mau.json')), true, 512, JSON_THROW_ON_ERROR);
        $products = $data['san_pham'];
        $this->assertGreaterThanOrEqual(8, count($products));
        $this->assertLessThanOrEqual(15, count($products));
        $this->assertCount(count($products), array_unique(array_column($products, 'slug')));
        $categories = array_column($data['danh_muc'], 'ten_danh_muc');
        $skus = [];
        $hasOptions = false;

        foreach ($products as $product) {
            $this->assertContains($product['danh_muc'], $categories);
            $this->assertNotSame('', trim($product['ten_san_pham']));
            $this->assertMatchesRegularExpression('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $product['slug']);
            $this->assertArrayNotHasKey('danh_gia', $product, 'Điểm sao phải tính từ đánh giá thật.');
            $this->assertNotEmpty($product['quy_cach']);
            $hasOptions = $hasOptions || count($product['quy_cach']) > 1;
            $names = [];

            foreach ($product['quy_cach'] as $variant) {
                $skus[] = $variant['sku'];
                $names[] = $variant['ten_quy_cach'];
                $this->assertSame(trim($variant['sku']), $variant['sku']);
                $this->assertNotSame('', $variant['sku']);
                $this->assertLessThanOrEqual(32, strlen($variant['sku']));
                $this->assertNotSame('', trim($variant['ten_quy_cach']));
                $this->assertIsInt($variant['gia_ban']);
                $this->assertGreaterThan(0, $variant['gia_ban']);
                $this->assertIsInt($variant['so_luong_ton']);
                $this->assertGreaterThanOrEqual(0, $variant['so_luong_ton']);
            }

            $this->assertCount(count($names), array_unique($names));
        }

        $this->assertCount(count($skus), array_unique($skus));
        $this->assertTrue($hasOptions, 'Cần sản phẩm có nhiều quy cách để làm giao diện.');
    }

    public function test_product_images_are_local_readable_images_with_sources(): void
    {
        $data = json_decode(file_get_contents(database_path('data/san_pham_mau.json')), true, 512, JSON_THROW_ON_ERROR);
        $sources = json_decode(file_get_contents(database_path('data/nguon_du_lieu.json')), true, 512, JSON_THROW_ON_ERROR);
        $paths = array_column($sources['anh'], 'tep_du_an');
        $hasGallery = false;

        foreach ($data['san_pham'] as $product) {
            foreach ($product['quy_cach'] as $variant) {
                $this->assertNotEmpty($variant['hinh_anh']);
                $hasGallery = $hasGallery || count($variant['hinh_anh']) > 1;

                foreach ($variant['hinh_anh'] as $path) {
                    $this->assertStringStartsWith('images/products/'.strtolower($variant['sku']).'/', $path);
                    $this->assertStringEndsWith('.webp', $path);
                    $this->assertStringNotContainsString('..', $path);
                    $this->assertContains('public/'.$path, $paths);
                    $source = collect($sources['anh'])->firstWhere('tep_du_an', 'public/'.$path);
                    $this->assertSame($variant['sku'], $source['sku']);
                    $this->assertFileExists(public_path($path));
                    $this->assertIsArray(getimagesize(public_path($path)));
                }
            }
        }

        $this->assertTrue($hasGallery, 'Cần dữ liệu để thử sản phẩm có nhiều ảnh.');
    }
}
