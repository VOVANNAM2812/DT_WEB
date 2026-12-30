import { DatabaseSchema, QuyCach, SanPham } from '../types';
import {
  getEffectiveVariantPrice,
  getProductVariants,
  getVariantPrimaryImage,
} from './format';

export interface SearchSuggestionItem {
  product: SanPham;
  variant: QuyCach;
  image: string;
  originalPrice: number;
  finalPrice: number;
  discountPercent: number;
  detailUrl: string;
  score: number;
}

/**
 * Chuẩn hóa chuỗi tiếng Việt để tìm kiếm không phân biệt hoa thường và dấu.
 */
export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeKeepDiacritics(input: string): string {
  return input.toLowerCase().replace(/\s+/g, ' ').trim();
}

function tokenizeWords(normalizedText: string): string[] {
  return normalizedText.split(/[^a-z0-9]+/).filter(Boolean);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsWholePhrase(normalizedText: string, normalizedPhrase: string): boolean {
  if (!normalizedText || !normalizedPhrase) return false;
  const escaped = escapeRegExp(normalizedPhrase).replace(/\s+/g, '[^a-z0-9]+');
  const pattern = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`);
  return pattern.test(normalizedText);
}

function allTokensMatchWordStart(words: string[], tokens: string[]): boolean {
  return tokens.every((token) => words.some((word) => word.startsWith(token)));
}

/**
 * Tìm kiếm và xếp hạng các quy cách sản phẩm đang hiển thị theo từ khóa.
 * Hỗ trợ tìm tiếng Việt có dấu / không dấu, khớp ranh giới từ và nhiều từ khóa.
 */
export function searchCatalogVariants(
  db: DatabaseSchema,
  rawQuery: string
): SearchSuggestionItem[] {
  const trimmed = rawQuery.trim();
  const normalizedQuery = normalizeSearchText(trimmed);
  const exactQuery = normalizeKeepDiacritics(trimmed);
  const tokens = tokenizeWords(normalizedQuery);

  const categoryNameById = new Map<number, string>();
  for (const cat of db.danh_muc) {
    categoryNameById.set(cat.ma_danh_muc, cat.ten_danh_muc);
  }

  const extraCategoryNamesByProduct = new Map<number, string[]>();
  for (const link of db.san_pham_danh_muc) {
    const catName = categoryNameById.get(link.ma_danh_muc);
    if (!catName) continue;
    const list = extraCategoryNamesByProduct.get(link.ma_san_pham) ?? [];
    list.push(catName);
    extraCategoryNamesByProduct.set(link.ma_san_pham, list);
  }

  const matches: SearchSuggestionItem[] = [];

  for (const product of db.san_pham) {
    if (product.hien_thi !== 1) continue;

    const mainCatName = categoryNameById.get(product.ma_danh_muc) ?? '';
    const extraCatNames = extraCategoryNamesByProduct.get(product.ma_san_pham) ?? [];
    const categoryText = [mainCatName, ...extraCatNames].filter(Boolean).join(' ');

    const nameNorm = normalizeSearchText(product.ten_san_pham);
    const nameExact = normalizeKeepDiacritics(product.ten_san_pham);
    const brandNorm = normalizeSearchText(product.thuong_hieu ?? '');
    const catNorm = normalizeSearchText(categoryText);
    const slugNorm = normalizeSearchText(product.slug.replace(/-/g, ' '));
    const descNorm = normalizeSearchText(
      [product.mo_ta ?? '', product.thanh_phan ?? '', product.cach_dung ?? ''].join(' ')
    );

    const variants = getProductVariants(db, product.ma_san_pham, true);
    for (const variant of variants) {
      const variantNorm = normalizeSearchText(variant.ten_quy_cach);
      const variantExact = normalizeKeepDiacritics(variant.ten_quy_cach);
      const skuNorm = normalizeSearchText(variant.sku);
      const skuCompact = skuNorm.replace(/[^a-z0-9]/g, '');
      const queryCompact = normalizedQuery.replace(/[^a-z0-9]/g, '');

      let score = 0;

      if (normalizedQuery) {
        const titleBlob = `${nameNorm} ${variantNorm} ${brandNorm} ${skuNorm} ${catNorm} ${slugNorm}`;
        const titleWords = tokenizeWords(titleBlob);
        const nameWords = tokenizeWords(nameNorm);
        const variantWords = tokenizeWords(variantNorm);
        const brandWords = tokenizeWords(brandNorm);
        const catWords = tokenizeWords(catNorm);

        const matchesSku =
          queryCompact.length >= 2 &&
          (skuNorm.includes(normalizedQuery) || skuCompact.includes(queryCompact));
        const matchesTitleTokens =
          tokens.length > 0 && allTokensMatchWordStart(titleWords, tokens);
        const matchesDescPhrase = containsWholePhrase(descNorm, normalizedQuery);

        if (!matchesSku && !matchesTitleTokens && !matchesDescPhrase) {
          continue;
        }

        // Xếp hạng mức độ liên quan để kết quả khớp tên/SKU lên đầu
        if (skuNorm === normalizedQuery || (queryCompact.length >= 2 && skuCompact === queryCompact)) {
          score += 120;
        } else if (nameNorm.startsWith(normalizedQuery)) {
          score += 105;
        } else if (containsWholePhrase(nameNorm, normalizedQuery)) {
          score += 90;
        } else if (tokens.length > 0 && allTokensMatchWordStart(nameWords, tokens)) {
          score += 80;
        } else if (containsWholePhrase(`${nameNorm} ${variantNorm}`, normalizedQuery)) {
          score += 75;
        } else if (matchesSku) {
          score += 70;
        } else if (
          tokens.length > 0 &&
          allTokensMatchWordStart([...nameWords, ...variantWords, ...brandWords], tokens)
        ) {
          score += 60;
        } else if (
          containsWholePhrase(catNorm, normalizedQuery) ||
          (tokens.length > 0 && allTokensMatchWordStart(catWords, tokens))
        ) {
          score += 45;
        } else if (matchesTitleTokens) {
          score += 35;
        } else {
          score += 20;
        }

        // Ưu tiên thêm nếu khớp chính xác cả dấu tiếng Việt
        if (exactQuery && (nameExact.includes(exactQuery) || variantExact.includes(exactQuery))) {
          score += 15;
        }

        // Ưu tiên nhẹ sản phẩm còn hàng khi cùng độ khớp
        if (variant.so_luong_ton > 0) {
          score += 2;
        }
      }

      const { originalPrice, finalPrice, discountPercent } = getEffectiveVariantPrice(
        db,
        variant.ma_quy_cach,
        variant.gia_ban
      );

      matches.push({
        product,
        variant,
        image: getVariantPrimaryImage(db, variant.ma_quy_cach),
        originalPrice,
        finalPrice,
        discountPercent,
        detailUrl: `/san-pham/${product.ma_danh_muc}/${product.ma_san_pham}?qc=${variant.ma_quy_cach}`,
        score,
      });
    }
  }

  if (normalizedQuery) {
    matches.sort(
      (a, b) =>
        b.score - a.score ||
        a.product.ma_san_pham - b.product.ma_san_pham ||
        a.variant.thu_tu - b.variant.thu_tu ||
        a.variant.ma_quy_cach - b.variant.ma_quy_cach
    );
  }

  return matches;
}

/**
 * Lấy danh sách sản phẩm gợi ý nổi bật khi người dùng mới nhấn vào ô tìm kiếm (chưa nhập từ khóa).
 * Mỗi sản phẩm chọn 1 quy cách đại diện còn hàng, ưu tiên sản phẩm đang giảm giá và đa dạng danh mục.
 */
export function getDefaultSuggestedVariants(
  db: DatabaseSchema,
  limit = 6
): SearchSuggestionItem[] {
  const perProduct: SearchSuggestionItem[] = [];

  for (const product of db.san_pham) {
    if (product.hien_thi !== 1) continue;
    const variants = getProductVariants(db, product.ma_san_pham, true);
    if (variants.length === 0) continue;

    const candidates: SearchSuggestionItem[] = variants.map((variant) => {
      const { originalPrice, finalPrice, discountPercent } = getEffectiveVariantPrice(
        db,
        variant.ma_quy_cach,
        variant.gia_ban
      );
      return {
        product,
        variant,
        image: getVariantPrimaryImage(db, variant.ma_quy_cach),
        originalPrice,
        finalPrice,
        discountPercent,
        detailUrl: `/san-pham/${product.ma_danh_muc}/${product.ma_san_pham}?qc=${variant.ma_quy_cach}`,
        score: (variant.so_luong_ton > 0 ? 100 : 0) + discountPercent,
      };
    });

    // Ưu tiên quy cách còn hàng, có giảm giá cao hơn, rồi theo thứ tự mặc định
    candidates.sort(
      (a, b) =>
        b.score - a.score ||
        a.variant.thu_tu - b.variant.thu_tu ||
        a.variant.ma_quy_cach - b.variant.ma_quy_cach
    );
    perProduct.push(candidates[0]);
  }

  // Xen kẽ theo danh mục để danh sách gợi ý ban đầu phong phú (Yến sào & Rong nho)
  const byCategory = new Map<number, SearchSuggestionItem[]>();
  for (const item of perProduct) {
    const catId = item.product.ma_danh_muc;
    const list = byCategory.get(catId) ?? [];
    list.push(item);
    byCategory.set(catId, list);
  }
  for (const list of byCategory.values()) {
    list.sort(
      (a, b) =>
        b.score - a.score || a.product.ma_san_pham - b.product.ma_san_pham
    );
  }

  const queues = Array.from(byCategory.values());
  const balanced: SearchSuggestionItem[] = [];
  while (balanced.length < limit) {
    let addedInRound = false;
    for (const q of queues) {
      const next = q.shift();
      if (next) {
        balanced.push(next);
        addedInRound = true;
        if (balanced.length >= limit) break;
      }
    }
    if (!addedInRound) break;
  }

  return balanced;
}

export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

/**
 * Tách chuỗi văn bản thành các đoạn có/không tô sáng khớp từ khóa (hỗ trợ bỏ dấu tiếng Việt).
 */
export function getHighlightSegments(text: string, rawQuery: string): HighlightSegment[] {
  const normalizedQuery = normalizeSearchText(rawQuery);
  if (!normalizedQuery || !text) {
    return [{ text, highlighted: false }];
  }

  const tokens = Array.from(new Set(tokenizeWords(normalizedQuery))).sort(
    (a, b) => b.length - a.length
  );

  if (tokens.length === 0) {
    return [{ text, highlighted: false }];
  }

  // Ánh xạ từng ký tự sau khi bỏ dấu về vị trí tương ứng trong chuỗi gốc
  const chars = Array.from(text);
  const normChars: string[] = [];
  const normToOrigIndex: number[] = [];

  for (let i = 0; i < chars.length; i++) {
    const stripped = chars[i]
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'd')
      .toLowerCase();
    for (const ch of stripped) {
      normChars.push(ch);
      normToOrigIndex.push(i);
    }
  }

  const normText = normChars.join('');
  const matchedCharFlags = new Array<boolean>(chars.length).fill(false);

  for (const token of tokens) {
    let startIdx = 0;
    while (startIdx < normText.length) {
      const found = normText.indexOf(token, startIdx);
      if (found === -1) break;
      const prevChar = found > 0 ? normText[found - 1] : '';
      const isWordStart = found === 0 || !/[a-z0-9]/.test(prevChar);
      if (isWordStart) {
        for (let k = found; k < found + token.length; k++) {
          const origIdx = normToOrigIndex[k];
          if (origIdx !== undefined) {
            matchedCharFlags[origIdx] = true;
          }
        }
      }
      startIdx = found + 1;
    }
  }

  const segments: HighlightSegment[] = [];
  let currentText = '';
  let currentFlag = matchedCharFlags[0] ?? false;

  for (let i = 0; i < chars.length; i++) {
    const flag = matchedCharFlags[i];
    if (flag !== currentFlag && currentText) {
      segments.push({ text: currentText, highlighted: currentFlag });
      currentText = chars[i];
      currentFlag = flag;
    } else {
      currentText += chars[i];
    }
  }
  if (currentText) {
    segments.push({ text: currentText, highlighted: currentFlag });
  }

  return segments;
}
