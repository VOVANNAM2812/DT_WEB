import type { DatabaseSchema, QuyCach, SanPham } from '../types';
import { slugifyVietnamese } from './format';

export function searchProducts(db: DatabaseSchema, input: string) {
  const query = slugifyVietnamese(input);
  const compact = query.replaceAll('-', '');
  const results: { product: SanPham; variant: QuyCach; rank: number }[] = [];
  if (input.trim() && !query) return results;

  const variants = new Map<number, QuyCach[]>();
  for (const v of db.quy_cach) {
    if (!v.hien_thi) continue;
    const group = variants.get(v.ma_san_pham) ?? [];
    group.push(v);
    variants.set(v.ma_san_pham, group);
  }
  for (const product of db.san_pham) {
    if (!product.hien_thi) continue;
    const title = slugifyVietnamese(product.ten_san_pham);
    const brand = slugifyVietnamese(product.thuong_hieu ?? '');
    const details = slugifyVietnamese([product.slug, product.mo_ta, product.thanh_phan, product.cach_dung].join(' '));
    const rows = variants.get(product.ma_san_pham) ?? [];
    rows.sort((a, b) => a.thu_tu - b.thu_tu || a.ma_quy_cach - b.ma_quy_cach);
    for (const variant of rows) {
      const sku = slugifyVietnamese(variant.sku).replaceAll('-', '');
      const pack = slugifyVietnamese(variant.ten_quy_cach);
      let rank = 0;
      if (query) {
        if (sku === compact) rank = 0;
        else if (sku.startsWith(compact) || title === query) rank = 1;
        else if (title.includes(query) || brand.includes(query) || sku.includes(compact)) rank = 2;
        else if (pack.includes(query) || query.split('-').every(word => [title, brand, pack, sku].some(field => field.includes(word)))) rank = 3;
        else if (details.includes(query)) rank = 4;
        else continue;
      }
      results.push({ product, variant, rank });
    }
  }
  return results.sort((a, b) => a.rank - b.rank);
}
