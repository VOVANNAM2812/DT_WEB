import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  Link2,
  Pencil,
  Percent,
  Plus,
  Search,
  Star,
  Tag,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import { useStore, type VariantInput } from '../../context/StoreContext';
import {
  ConfirmDialog,
  normalizeSkuFolder,
  readImageFileAsDataUrl,
  uploadVariantImageFiles,
} from '../../components/ConfirmDialog';
import { ImageLightbox } from '../../components/ImageLightbox';
import {
  AdminAlert,
  AdminSortControl,
  AdminStatusBadge,
  compareValues,
  SortableTh,
  toggleSortState,
  type SortColumnOption,
  type SortDirection,
} from '../../components/admin/AdminUI';
import {
  formatDateTime,
  formatVND,
  getProductBestDiscount,
  getProductPriceSummary,
  getProductPrimaryImage,
  getProductVariants,
  handleImageError,
  normalizeSqlDateTime,
  parsePromotionDateTime,
  productBelongsToCategory,
  resolveAssetUrl,
  slugifyVietnamese,
} from '../../utils/format';

type ProductSortKey = 'name' | 'category' | 'price' | 'stock' | 'status';

const PRODUCT_SORT_OPTIONS: SortColumnOption<ProductSortKey>[] = [
  { key: 'name', label: 'Tên sản phẩm', type: 'text' },
  { key: 'category', label: 'Danh mục', type: 'text' },
  { key: 'price', label: 'Giá bán', type: 'number' },
  { key: 'stock', label: 'Tồn kho', type: 'number' },
  { key: 'status', label: 'Hiển thị', type: 'text' },
];

export const AdminProductsPage: React.FC = () => {
  const { db, toggleProductVisibility, showToast } = useStore();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [sugarFreeFilter, setSugarFreeFilter] = useState<string>('ALL');
  const [visibilityFilter, setVisibilityFilter] = useState<string>('ALL');
  const [sortKey, setSortKey] = useState<ProductSortKey>('name');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: React.ReactNode;
    confirmLabel: string;
    variant?: 'danger' | 'primary';
    onConfirm: () => void;
  } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = db.san_pham.filter((p) => {
      if (catFilter !== 'ALL' && !productBelongsToCategory(db, p, Number(catFilter))) return false;
      if (sugarFreeFilter !== 'ALL' && Number(p.khong_duong ?? 0) !== Number(sugarFreeFilter)) return false;
      if (visibilityFilter !== 'ALL' && p.hien_thi !== Number(visibilityFilter)) return false;
      if (q) {
        const variants = getProductVariants(db, p.ma_san_pham, false);
        const variantStr = variants.map((v) => `${v.sku} ${v.ten_quy_cach}`).join(' ');
        if (
          !`${p.ma_san_pham} ${p.slug} ${p.ten_san_pham} ${p.thuong_hieu ?? ''} ${variantStr}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
      }
      return true;
    });

    return list.slice().sort((a, b) => {
      if (sortKey === 'category') {
        const ca = db.danh_muc.find((c) => c.ma_danh_muc === a.ma_danh_muc)?.ten_danh_muc ?? '';
        const cb = db.danh_muc.find((c) => c.ma_danh_muc === b.ma_danh_muc)?.ten_danh_muc ?? '';
        return compareValues(ca, cb, sortDir);
      }
      if (sortKey === 'price') {
        return compareValues(
          getProductPriceSummary(db, a.ma_san_pham, false).minPrice,
          getProductPriceSummary(db, b.ma_san_pham, false).minPrice,
          sortDir
        );
      }
      if (sortKey === 'stock') {
        return compareValues(
          getProductPriceSummary(db, a.ma_san_pham, false).totalStock,
          getProductPriceSummary(db, b.ma_san_pham, false).totalStock,
          sortDir
        );
      }
      if (sortKey === 'status') {
        return compareValues(a.hien_thi === 1 ? 'Hiện' : 'Ẩn', b.hien_thi === 1 ? 'Hiện' : 'Ẩn', sortDir);
      }
      return compareValues(a.ten_san_pham, b.ten_san_pham, sortDir);
    });
  }, [db, search, catFilter, sugarFreeFilter, visibilityFilter, sortKey, sortDir]);

  const handleSortCol = (key: ProductSortKey) => {
    const next = toggleSortState(sortKey, sortDir, key);
    setSortKey(next.key);
    setSortDir(next.dir);
  };

  const visibleCount = db.san_pham.filter((p) => p.hien_thi === 1).length;
  const promoCount = db.san_pham.filter((p) => getProductBestDiscount(db, p.ma_san_pham) !== null).length;

  const filteredIds = filtered.map((p) => p.ma_san_pham);
  const allFilteredSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));

  const toggleSelectOne = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const handleSingleVisibility = (id: number, name: string, currentlyVisible: boolean) => {
    if (currentlyVisible) {
      setConfirmState({
        title: 'Ẩn sản phẩm khỏi cửa hàng?',
        description: (
          <>
            Sản phẩm <strong>{name}</strong> sẽ được ẩn (không xóa dữ liệu) và khách hàng sẽ không thấy trên gian hàng.
          </>
        ),
        confirmLabel: 'Ẩn sản phẩm',
        variant: 'danger',
        onConfirm: () => {
          toggleProductVisibility(id);
          setConfirmState(null);
        },
      });
    } else {
      toggleProductVisibility(id);
    }
  };

  const handleBulkVisibility = (targetVisible: 0 | 1) => {
    const targets = db.san_pham.filter(
      (p) => selectedIds.includes(p.ma_san_pham) && p.hien_thi !== targetVisible
    );
    if (targets.length === 0) {
      showToast(
        targetVisible === 0
          ? 'Các sản phẩm đã chọn đều đang ở trạng thái ẩn.'
          : 'Các sản phẩm đã chọn đều đang hiển thị.'
      );
      return;
    }

    setConfirmState({
      title: targetVisible === 0 ? 'Ẩn nhiều sản phẩm?' : 'Hiển thị nhiều sản phẩm?',
      description: (
        <>
          Bạn có chắc muốn <strong>{targetVisible === 0 ? 'ẩn' : 'hiển thị lại'}</strong>{' '}
          <strong>{targets.length} sản phẩm</strong> đã chọn không?
        </>
      ),
      confirmLabel: targetVisible === 0 ? `Ẩn ${targets.length} SP` : `Hiện ${targets.length} SP`,
      variant: targetVisible === 0 ? 'danger' : 'primary',
      onConfirm: () => {
        targets.forEach((p) => toggleProductVisibility(p.ma_san_pham));
        setSelectedIds([]);
        setConfirmState(null);
      },
    });
  };

  const hasActiveFilter =
    search.trim() !== '' ||
    catFilter !== 'ALL' ||
    sugarFreeFilter !== 'ALL' ||
    visibilityFilter !== 'ALL';

  const resetFilters = () => {
    setSearch('');
    setCatFilter('ALL');
    setSugarFreeFilter('ALL');
    setVisibilityFilter('ALL');
  };

  return (
    <div className="admin-page">
      {/* Compact Header */}
      <div className="admin-page-head">
        <div>
          <h1>Quản lý sản phẩm</h1>
          <p className="admin-page-subtitle">
            {db.san_pham.length} sản phẩm ({db.quy_cach.length} quy cách) ·{' '}
            <strong className="text-brand-700">{visibleCount}</strong> đang hiện ·{' '}
            <strong className="text-red-700">{promoCount}</strong> khuyến mãi
          </p>
        </div>
        <div className="admin-page-actions">
          <Link to="/admin/quan-ly-danh-muc" className="btn btn-outline btn-sm">
            Danh mục
          </Link>
          <Link to="/admin/quan-ly-san-pham/them" className="btn btn-primary btn-sm">
            <Plus size={15} /> Thêm sản phẩm
          </Link>
        </div>
      </div>

      {/* Compact Single-Row Filter Bar */}
      <div className="rounded-xl border border-stone-200 bg-white p-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_165px_145px_145px_auto]">
          <div className="admin-url-input-wrap">
            <span className="admin-url-input-icon">
              <Search size={15} />
            </span>
            <input
              className="form-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã SKU, tên sản phẩm, quy cách..."
            />
          </div>
          <select className="form-select" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="ALL">Tất cả danh mục</option>
            {db.danh_muc.map((c) => (
              <option key={c.ma_danh_muc} value={c.ma_danh_muc}>
                {c.ten_danh_muc}
              </option>
            ))}
          </select>
          <select className="form-select" value={sugarFreeFilter} onChange={(e) => setSugarFreeFilter(e.target.value)}>
            <option value="ALL">Đường: Tất cả</option>
            <option value="1">Không đường</option>
            <option value="0">Có đường</option>
          </select>
          <select className="form-select" value={visibilityFilter} onChange={(e) => setVisibilityFilter(e.target.value)}>
            <option value="ALL">Hiển thị: Tất cả</option>
            <option value="1">Đang hiện</option>
            <option value="0">Đang ẩn</option>
          </select>
          {hasActiveFilter && (
            <button
              type="button"
              className="btn btn-ghost btn-sm whitespace-nowrap"
              onClick={resetFilters}
            >
              <X size={14} /> Xóa lọc
            </button>
          )}
        </div>
        <div className="mt-2.5 flex flex-wrap items-center justify-end border-t border-stone-100 pt-2.5">
          <AdminSortControl
            options={PRODUCT_SORT_OPTIONS}
            sortKey={sortKey}
            sortDir={sortDir}
            onChangeKey={setSortKey}
            onChangeDir={setSortDir}
          />
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="admin-bulk-bar">
          <strong>Đã chọn {selectedIds.length} sản phẩm</strong>
          <div className="admin-bulk-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => handleBulkVisibility(1)}>
              <Eye size={14} /> Hiện đã chọn
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => handleBulkVisibility(0)}>
              <EyeOff size={14} /> Ẩn đã chọn
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedIds([])}>
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {/* Compact Desktop Table (6 clean columns) */}
      <div className="card table-wrap admin-desktop-table">
        <table className="data-table admin-table">
          <thead>
            <tr>
              <th style={{ width: 40, textAlign: 'center' }}>
                <input
                  type="checkbox"
                  className="admin-check"
                  checked={allFilteredSelected}
                  onChange={toggleSelectAll}
                  aria-label="Chọn tất cả sản phẩm"
                />
              </th>
              <SortableTh
                label={`Sản phẩm (${filtered.length})`}
                sortKey="name"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
              />
              <SortableTh
                label="Danh mục"
                sortKey="category"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                className="admin-col-hide-lg"
                style={{ width: 140 }}
              />
              <SortableTh
                label="Giá bán"
                sortKey="price"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                align="right"
                style={{ width: 165 }}
              />
              <SortableTh
                label="Tồn"
                sortKey="stock"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                align="right"
                style={{ width: 88 }}
              />
              <SortableTh
                label="Hiển thị"
                sortKey="status"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                align="right"
                style={{ width: 142 }}
              />
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                  Không tìm thấy sản phẩm phù hợp.
                </td>
              </tr>
            ) : (
              filtered.map((p) => {
                const cat = db.danh_muc.find((c) => c.ma_danh_muc === p.ma_danh_muc);
                const promo = getProductBestDiscount(db, p.ma_san_pham);
                const variants = getProductVariants(db, p.ma_san_pham, false);
                const summary = getProductPriceSummary(db, p.ma_san_pham, false);
                const priceLabel =
                  summary.variantCount === 0
                    ? '—'
                    : summary.minPrice === summary.maxPrice
                      ? formatVND(summary.minPrice)
                      : `${formatVND(summary.minPrice)} – ${formatVND(summary.maxPrice)}`;
                const isSelected = selectedIds.includes(p.ma_san_pham);
                return (
                  <tr
                    key={p.ma_san_pham}
                    className="admin-clickable-row"
                    onClick={() => navigate(`/admin/quan-ly-san-pham/${p.ma_san_pham}`)}
                    style={{ opacity: p.hien_thi === 1 ? 1 : 0.65 }}
                  >
                    <td style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="admin-check"
                        checked={isSelected}
                        onChange={() => toggleSelectOne(p.ma_san_pham)}
                        aria-label={`Chọn ${p.ten_san_pham}`}
                      />
                    </td>
                    <td>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={getProductPrimaryImage(db, p.ma_san_pham)}
                          alt={p.ten_san_pham}
                          onError={handleImageError}
                          className="h-10 w-10 shrink-0 rounded-md border border-stone-200 object-cover"
                        />
                        <div className="min-w-0">
                          <strong className="line-clamp-1 block text-sm font-bold text-stone-900">
                            {p.ten_san_pham}
                          </strong>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
                            <span className="font-mono font-semibold text-stone-600">#{p.ma_san_pham}</span>
                            <span>·</span>
                            <span>{variants.length} quy cách</span>
                            {p.khong_duong === 1 && (
                              <span className="rounded bg-teal-50 px-1.5 py-0.2 text-[11px] font-semibold text-teal-700">
                                Không đường
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="admin-col-hide-lg whitespace-nowrap text-xs font-medium text-stone-600">
                      {cat?.ten_danh_muc ?? `#${p.ma_danh_muc}`}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <strong className="text-sm font-bold text-stone-900">{priceLabel}</strong>
                      {promo && (
                        <div className="mt-0.5">
                          <span className="inline-block rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-bold text-red-700">
                            -{promo.phan_tram_giam}%
                          </span>
                        </div>
                      )}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <strong className="text-sm font-bold text-stone-800">
                        {summary.totalStock}
                      </strong>
                    </td>
                    <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center justify-end gap-2">
                        <AdminStatusBadge
                          label={p.hien_thi === 1 ? 'Hiện' : 'Ẩn'}
                          tone={p.hien_thi === 1 ? 'success' : 'neutral'}
                        />
                        <button
                          type="button"
                          className={`admin-icon-btn ${p.hien_thi === 1 ? 'is-danger' : 'is-primary'}`}
                          title={p.hien_thi === 1 ? 'Ẩn sản phẩm' : 'Hiển thị sản phẩm'}
                          aria-label={p.hien_thi === 1 ? `Ẩn ${p.ten_san_pham}` : `Hiển thị ${p.ten_san_pham}`}
                          onClick={() => handleSingleVisibility(p.ma_san_pham, p.ten_san_pham, p.hien_thi === 1)}
                        >
                          {p.hien_thi === 1 ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Compact Mobile Cards */}
      <div className="admin-mobile-cards">
        <div className="admin-mobile-select-bar">
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              className="admin-check"
              checked={allFilteredSelected}
              onChange={toggleSelectAll}
            />
            <span>Chọn tất cả ({filtered.length})</span>
          </label>
          {selectedIds.length > 0 && (
            <span style={{ color: 'var(--brand-primary)' }}>Đã chọn: {selectedIds.length}</span>
          )}
        </div>

        {filtered.map((p) => {
          const cat = db.danh_muc.find((c) => c.ma_danh_muc === p.ma_danh_muc);
          const promo = getProductBestDiscount(db, p.ma_san_pham);
          const summary = getProductPriceSummary(db, p.ma_san_pham, false);
          const priceLabel =
            summary.variantCount === 0
              ? '—'
              : summary.minPrice === summary.maxPrice
                ? formatVND(summary.minPrice)
                : `${formatVND(summary.minPrice)} – ${formatVND(summary.maxPrice)}`;
          const isSelected = selectedIds.includes(p.ma_san_pham);
          return (
            <div
              key={p.ma_san_pham}
              className={`admin-clickable-row grid gap-2.5 rounded-xl border bg-white p-3 ${
                isSelected ? 'border-brand-600' : 'border-stone-200'
              }`}
              onClick={() => navigate(`/admin/quan-ly-san-pham/${p.ma_san_pham}`)}
              style={{ opacity: p.hien_thi === 1 ? 1 : 0.7 }}
            >
              <div className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  className="admin-check mt-1"
                  checked={isSelected}
                  onClick={(e) => e.stopPropagation()}
                  onChange={() => toggleSelectOne(p.ma_san_pham)}
                  aria-label={`Chọn ${p.ten_san_pham}`}
                />
                <img
                  src={getProductPrimaryImage(db, p.ma_san_pham)}
                  alt={p.ten_san_pham}
                  onError={handleImageError}
                  className="h-12 w-12 shrink-0 rounded-md border border-stone-200 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <strong className="line-clamp-2 block text-sm font-bold text-stone-900">
                    {p.ten_san_pham}
                  </strong>
                  <div className="mt-0.5 text-xs text-stone-500">
                    #{p.ma_san_pham} · {cat?.ten_danh_muc} · {summary.variantCount} QC
                    {p.khong_duong === 1 ? ' · Không đường' : ''}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-stone-100 pt-2">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <strong className="text-sm font-extrabold text-brand-700">{priceLabel}</strong>
                  {promo && (
                    <span className="rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-bold text-red-700">
                      -{promo.phan_tram_giam}%
                    </span>
                  )}
                  <span className="text-stone-500">· Tồn {summary.totalStock}</span>
                </div>
                <button
                  type="button"
                  className={`btn btn-sm ${p.hien_thi === 1 ? 'btn-danger' : 'btn-primary'}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSingleVisibility(p.ma_san_pham, p.ten_san_pham, p.hien_thi === 1);
                  }}
                >
                  {p.hien_thi === 1 ? (
                    <>
                      <EyeOff size={13} /> Ẩn
                    </>
                  ) : (
                    <>
                      <Eye size={13} /> Hiện
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        variant={confirmState?.variant}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
};

export const AdminProductFormPage: React.FC = () => {
  const { productId } = useParams<{ productId?: string }>();
  const { db, saveProduct } = useStore();
  const navigate = useNavigate();

  const existing = productId
    ? db.san_pham.find((p) => p.ma_san_pham === Number(productId))
    : undefined;

  const initialVariants: VariantInput[] = useMemo(() => {
    if (!existing) {
      return [
        {
          sku: '',
          ten_quy_cach: 'Hũ lẻ 70ml',
          thu_tu: 1,
          gia_ban: 250000,
          so_luong_ton: 50,
          hien_thi: 1,
          imageUrls: [],
        },
      ];
    }
    const list = getProductVariants(db, existing.ma_san_pham, false);
    if (list.length === 0) {
      return [
        {
          sku: '',
          ten_quy_cach: 'Tiêu chuẩn',
          thu_tu: 1,
          gia_ban: 100000,
          so_luong_ton: 0,
          hien_thi: 1,
          imageUrls: [],
        },
      ];
    }
    return list.map((q) => ({
      ma_quy_cach: q.ma_quy_cach,
      sku: q.sku,
      ten_quy_cach: q.ten_quy_cach,
      thu_tu: q.thu_tu,
      gia_ban: q.gia_ban,
      so_luong_ton: q.so_luong_ton,
      hien_thi: q.hien_thi,
      imageUrls: db.anh_quy_cach
        .filter((a) => a.ma_quy_cach === q.ma_quy_cach)
        .slice()
        .sort((a, b) => a.thu_tu - b.thu_tu || a.ma_anh - b.ma_anh)
        .map((a) => a.duong_dan_anh),
      promoIds: db.quy_cach_khuyen_mai
        .filter((l) => l.ma_quy_cach === q.ma_quy_cach)
        .map((l) => l.ma_khuyen_mai),
    }));
  }, [db, existing]);

  const existingExtraCatIds = existing
    ? db.san_pham_danh_muc
        .filter((l) => l.ma_san_pham === existing.ma_san_pham)
        .map((l) => l.ma_danh_muc)
    : [];

  const [maDanhMuc, setMaDanhMuc] = useState(
    existing?.ma_danh_muc ?? db.danh_muc[0]?.ma_danh_muc ?? 1
  );
  const [extraCatIds, setExtraCatIds] = useState<number[]>(existingExtraCatIds);
  const [tenSanPham, setTenSanPham] = useState(existing?.ten_san_pham ?? '');
  const [slug, setSlug] = useState(existing?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(Boolean(existing?.slug));
  const [thuongHieu, setThuongHieu] = useState(existing?.thuong_hieu ?? 'DTNest');
  const [moTa, setMoTa] = useState(existing?.mo_ta ?? '');
  const [thanhPhan, setThanhPhan] = useState(existing?.thanh_phan ?? '');
  const [cachDung, setCachDung] = useState(existing?.cach_dung ?? '');
  const [khongDuong, setKhongDuong] = useState<0 | 1>(existing?.khong_duong === 1 ? 1 : 0);
  const [hienThi, setHienThi] = useState<0 | 1>(existing ? existing.hien_thi : 1);
  const [variants, setVariants] = useState<VariantInput[]>(initialVariants);
  const [urlDrafts, setUrlDrafts] = useState<Record<number, string>>({});
  const [draggingVariantIdx, setDraggingVariantIdx] = useState<number | null>(null);
  const [uploadingVariantIdx, setUploadingVariantIdx] = useState<number | null>(null);
  const [openPromoMenuIdx, setOpenPromoMenuIdx] = useState<number | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (openPromoMenuIdx === null) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-promo-dropdown]')) {
        setOpenPromoMenuIdx(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPromoMenuIdx(null);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openPromoMenuIdx]);
  const [confirmRemoveImg, setConfirmRemoveImg] = useState<{
    variantIdx: number;
    imgIdx: number;
  } | null>(null);
  const [previewLightbox, setPreviewLightbox] = useState<{
    variantIdx: number;
    imgIdx: number;
  } | null>(null);

  const handleNameChange = (value: string) => {
    setTenSanPham(value);
    if (!slugTouched) {
      setSlug(slugifyVietnamese(value));
    }
  };

  const updateVariant = (idx: number, patch: Partial<VariantInput>) => {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  };

  const addVariant = () => {
    setVariants((prev) => [
      ...prev,
      {
        sku: '',
        ten_quy_cach: '',
        thu_tu: prev.length + 1,
        gia_ban: prev[prev.length - 1]?.gia_ban ?? 250000,
        so_luong_ton: 50,
        hien_thi: 1,
        imageUrls: [],
      },
    ]);
  };

  const removeVariant = (idx: number) => {
    setVariants((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const addVariantImageFiles = async (variantIdx: number, files: File[]) => {
    const validFiles = files.filter((f) => f.type.startsWith('image/'));
    if (validFiles.length === 0) return;

    const sku = (variants[variantIdx]?.sku ?? '').trim();
    const skuFolder = normalizeSkuFolder(sku);
    if (!skuFolder) {
      setError('Vui lòng nhập mã SKU cho quy cách trước khi tải ảnh lên.');
      return;
    }

    setError('');
    setUploadingVariantIdx(variantIdx);
    try {
      const urls = await uploadVariantImageFiles(sku, validFiles);
      setVariants((prev) =>
        prev.map((v, i) => (i === variantIdx ? { ...v, imageUrls: [...v.imageUrls, ...urls] } : v))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể tải ảnh lên thư mục mã SKU.'
      );
    } finally {
      setUploadingVariantIdx((curr) => (curr === variantIdx ? null : curr));
    }
  };

  const handleAddVariantImageUrl = (variantIdx: number) => {
    const trimmed = (urlDrafts[variantIdx] ?? '').trim();
    if (!trimmed) return;
    setVariants((prev) =>
      prev.map((v, i) => (i === variantIdx ? { ...v, imageUrls: [...v.imageUrls, trimmed] } : v))
    );
    setUrlDrafts((prev) => ({ ...prev, [variantIdx]: '' }));
  };

  const handleSetPrimaryVariantImage = (variantIdx: number, imgIdx: number) => {
    if (imgIdx <= 0) return;
    setVariants((prev) =>
      prev.map((v, i) => {
        if (i !== variantIdx) return v;
        const target = v.imageUrls[imgIdx];
        if (!target) return v;
        return {
          ...v,
          imageUrls: [target, ...v.imageUrls.filter((_, k) => k !== imgIdx)],
        };
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const normalizedVariants = variants.map((v, idx) => ({
      ...v,
      thu_tu: Number.isFinite(Number(v.thu_tu)) ? Number(v.thu_tu) : idx + 1,
      gia_ban: Number(v.gia_ban),
      so_luong_ton: Number(v.so_luong_ton),
    }));
    const res = await saveProduct(
      {
        ma_san_pham: existing?.ma_san_pham,
        ma_danh_muc: maDanhMuc,
        ten_san_pham: tenSanPham,
        slug: slug.trim() || slugifyVietnamese(tenSanPham),
        thuong_hieu: thuongHieu,
        mo_ta: moTa,
        thanh_phan: thanhPhan,
        cach_dung: cachDung,
        khong_duong: khongDuong,
        hien_thi: hienThi,
      },
      normalizedVariants,
      [],
      extraCatIds
    );
    if (!res.ok) {
      setError(res.error ?? 'Không thể lưu sản phẩm');
      return;
    }
    navigate('/admin/quan-ly-san-pham');
  };

  const totalStockAll = variants.reduce((s, v) => s + (Number(v.so_luong_ton) || 0), 0);
  const validPrices = variants.map((v) => Number(v.gia_ban) || 0).filter((p) => p > 0);
  const minVariantPrice = validPrices.length > 0 ? Math.min(...validPrices) : 0;
  const maxVariantPrice = validPrices.length > 0 ? Math.max(...validPrices) : 0;

  return (
    <form onSubmit={handleSubmit} className="admin-page">
      <div className="admin-page-head">
        <div className="admin-page-head-left">
          <Link to="/admin/quan-ly-san-pham" className="btn btn-outline btn-sm">
            ← Quay lại
          </Link>
          <div>
            <h1>
              {existing ? `Chi tiết sản phẩm #${existing.ma_san_pham}` : 'Thêm sản phẩm mới'}
            </h1>
            {existing && (
              <p className="admin-page-subtitle">
                Slug: <code>{existing.slug}</code> · {variants.length} quy cách
              </p>
            )}
          </div>
        </div>
        <div className="admin-page-actions">
          <button type="submit" className="btn btn-primary btn-sm">
            {existing ? 'Lưu thay đổi' : 'Thêm sản phẩm'}
          </button>
        </div>
      </div>

      {error && <AdminAlert variant="error">{error}</AdminAlert>}

      <div className="admin-detail-grid">
        <div className="admin-detail-main">
          <div className="card admin-card-pad">
            <h3 style={{ margin: 0 }}>Thông tin sản phẩm</h3>
            <div className="form-group">
              <label className="form-label">Tên sản phẩm *</label>
              <input
                className="form-input"
                required
                placeholder="VD: DTNest - Yến chưng đường phèn"
                value={tenSanPham}
                onChange={(e) => handleNameChange(e.target.value)}
              />
            </div>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Slug URL *</label>
                <input
                  className="form-input"
                  required
                  placeholder="dtnest-yen-chung-duong-phen"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Thương hiệu</label>
                <input
                  className="form-input"
                  placeholder="VD: DTNest, KhaNest, Okinawa..."
                  value={thuongHieu}
                  onChange={(e) => setThuongHieu(e.target.value)}
                />
              </div>
            </div>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Danh mục chính *</label>
                <select
                  className="form-select"
                  value={maDanhMuc}
                  onChange={(e) => setMaDanhMuc(Number(e.target.value))}
                >
                  {db.danh_muc.map((c) => (
                    <option key={c.ma_danh_muc} value={c.ma_danh_muc}>
                      #{c.ma_danh_muc} — {c.ten_danh_muc}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Danh mục bổ sung</label>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', paddingTop: 6 }}>
                  {db.danh_muc
                    .filter((c) => c.ma_danh_muc !== maDanhMuc)
                    .map((c) => (
                      <label key={c.ma_danh_muc} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.86rem', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={extraCatIds.includes(c.ma_danh_muc)}
                          onChange={(e) =>
                            setExtraCatIds((prev) =>
                              e.target.checked
                                ? [...prev, c.ma_danh_muc]
                                : prev.filter((id) => id !== c.ma_danh_muc)
                            )
                          }
                        />
                        <span>{c.ten_danh_muc}</span>
                      </label>
                    ))}
                </div>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Mô tả</label>
              <textarea className="form-textarea" rows={3} value={moTa} onChange={(e) => setMoTa(e.target.value)} />
            </div>
            <div className="form-grid-2">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Thành phần</label>
                <textarea className="form-textarea" rows={3} value={thanhPhan} onChange={(e) => setThanhPhan(e.target.value)} />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Cách dùng</label>
                <textarea className="form-textarea" rows={3} value={cachDung} onChange={(e) => setCachDung(e.target.value)} />
              </div>
            </div>
          </div>

          {/* Danh sách Quy cách & Ảnh quy cách */}
          <div className="card admin-card-pad">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div>
                <h3 style={{ margin: 0 }}>Phân loại theo quy cách ({variants.length})</h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Mỗi quy cách (hũ lẻ, khay, lốc, hộp quà, hương vị...) có mã SKU, giá bán, tồn kho và thư viện ảnh riêng.
                </p>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={addVariant}>
                <Plus size={14} /> Thêm quy cách
              </button>
            </div>

            <div className="admin-variant-list">
              {variants.map((v, vIdx) => (
                <div key={v.ma_quy_cach ?? `new-${vIdx}`} className="admin-variant-card">
                  <div className="admin-variant-head">
                    <strong>
                      Quy cách #{vIdx + 1}
                      {v.ma_quy_cach ? ` (ID #${v.ma_quy_cach})` : ' (Mới)'}
                    </strong>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={v.hien_thi === 1}
                          onChange={(e) => updateVariant(vIdx, { hien_thi: e.target.checked ? 1 : 0 })}
                        />
                        <span>Hiển thị</span>
                      </label>
                      {variants.length > 1 && (
                        <button
                          type="button"
                          className="admin-icon-btn is-danger"
                          title="Xóa quy cách này"
                          onClick={() => removeVariant(vIdx)}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="form-grid-2">
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Tên quy cách *</label>
                      <input
                        className="form-input"
                        required
                        placeholder="VD: Hũ lẻ 70ml, Hộp quà 6 hũ x 70ml..."
                        value={v.ten_quy_cach}
                        onChange={(e) => updateVariant(vIdx, { ten_quy_cach: e.target.value })}
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Mã SKU *</label>
                      <input
                        className="form-input"
                        required
                        placeholder="VD: DT-YDP70HQ"
                        value={v.sku}
                        onChange={(e) => updateVariant(vIdx, { sku: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="admin-variant-num-grid">
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Giá bán (VNĐ) *</label>
                      <input
                        type="number"
                        min={1}
                        required
                        className="form-input"
                        value={v.gia_ban}
                        onChange={(e) => updateVariant(vIdx, { gia_ban: Number(e.target.value) })}
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">
                        {v.ma_quy_cach ? 'Số lượng tồn (khóa)' : 'Số lượng tồn ban đầu *'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        required={!v.ma_quy_cach}
                        disabled={Boolean(v.ma_quy_cach)}
                        className="form-input"
                        title={
                          v.ma_quy_cach
                            ? 'Tồn kho của SKU đã tồn tại chỉ được điều chỉnh tại Quản lý kho.'
                            : undefined
                        }
                        value={v.so_luong_ton}
                        onChange={(e) => {
                          if (v.ma_quy_cach) return;
                          updateVariant(vIdx, { so_luong_ton: Number(e.target.value) });
                        }}
                      />
                      {v.ma_quy_cach && (
                        <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          Chỉ điều chỉnh tại{' '}
                          <Link
                            to={`/admin/quan-ly-kho/dieu-chinh?q=${encodeURIComponent(v.sku)}`}
                            className="text-brand-700 underline"
                          >
                            Quản lý kho
                          </Link>
                          .
                        </p>
                      )}
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Thứ tự</label>
                      <input
                        type="number"
                        min={0}
                        className="form-input"
                        value={v.thu_tu}
                        onChange={(e) => updateVariant(vIdx, { thu_tu: Number(e.target.value) })}
                      />
                    </div>
                  </div>

                  {/* Khuyến mãi áp dụng cho quy cách (Dropdown Checkbox Menu) */}
                  {(() => {
                    const vPromos = v.promoIds ?? [];
                    const selectedPromos = db.khuyen_mai.filter((km) =>
                      vPromos.includes(km.ma_khuyen_mai)
                    );
                    const maxDiscount =
                      selectedPromos.length > 0
                        ? Math.max(...selectedPromos.map((km) => km.phan_tram_giam))
                        : 0;
                    const discountedPrice =
                      maxDiscount > 0 && v.gia_ban > 0
                        ? Math.round((v.gia_ban * (100 - maxDiscount)) / 100)
                        : null;
                    const isMenuOpen = openPromoMenuIdx === vIdx;

                    return (
                      <div className="space-y-2 border-t border-stone-200 pt-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
                            <Tag size={14} className="text-brand-700" />
                            <span>Khuyến mãi áp dụng</span>
                          </div>
                          {discountedPrice !== null && (
                            <span className="text-xs font-semibold text-stone-600">
                              Giá sau giảm (-{maxDiscount}%):{' '}
                              <strong className="text-red-700">{formatVND(discountedPrice)}</strong>
                            </span>
                          )}
                        </div>

                        {db.khuyen_mai.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-500">
                            Chưa có chương trình khuyến mãi nào.
                          </div>
                        ) : (
                          <div className="relative" data-promo-dropdown>
                            <button
                              type="button"
                              onClick={() => setOpenPromoMenuIdx(isMenuOpen ? null : vIdx)}
                              aria-expanded={isMenuOpen}
                              className={`flex h-10 w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 text-left text-sm transition-colors ${
                                isMenuOpen
                                  ? 'border-brand-600 ring-2 ring-brand-600/15'
                                  : 'border-stone-300 hover:border-stone-400'
                              }`}
                            >
                              <span
                                className={`truncate ${
                                  selectedPromos.length > 0
                                    ? 'font-semibold text-stone-900'
                                    : 'text-stone-400'
                                }`}
                              >
                                {selectedPromos.length === 0
                                  ? 'Chọn khuyến mãi áp dụng...'
                                  : `Đã chọn ${selectedPromos.length} chương trình khuyến mãi`}
                              </span>
                              <ChevronDown
                                size={16}
                                className={`shrink-0 text-stone-500 transition-transform ${
                                  isMenuOpen ? 'rotate-180' : ''
                                }`}
                              />
                            </button>

                            {isMenuOpen && (
                              <div className="absolute left-0 right-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-lg">
                                <div className="max-h-60 divide-y divide-stone-100 overflow-y-auto overscroll-contain p-1.5">
                                  {db.khuyen_mai.map((km) => {
                                    const checked = vPromos.includes(km.ma_khuyen_mai);
                                    return (
                                      <label
                                        key={km.ma_khuyen_mai}
                                        className={`flex cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 transition-colors ${
                                          checked ? 'bg-emerald-50/70' : 'hover:bg-stone-50'
                                        }`}
                                      >
                                        <input
                                          type="checkbox"
                                          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-brand-600"
                                          checked={checked}
                                          onChange={(e) => {
                                            const nextIds = e.target.checked
                                              ? [...vPromos, km.ma_khuyen_mai]
                                              : vPromos.filter((id) => id !== km.ma_khuyen_mai);
                                            updateVariant(vIdx, { promoIds: nextIds });
                                          }}
                                        />
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center justify-between gap-2">
                                            <strong className="line-clamp-1 text-xs font-bold text-stone-900">
                                              {km.ten_khuyen_mai}
                                            </strong>
                                            <span className="shrink-0 rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-extrabold text-red-700">
                                              -{km.phan_tram_giam}%
                                            </span>
                                          </div>
                                          <div className="mt-0.5 truncate text-[11px] text-stone-500">
                                            {formatDateTime(km.ngay_bat_dau)} – {formatDateTime(km.ngay_ket_thuc)}
                                          </div>
                                        </div>
                                      </label>
                                    );
                                  })}
                                </div>
                                <div className="flex items-center justify-between border-t border-stone-200 bg-stone-50 px-3 py-2">
                                  {vPromos.length > 0 ? (
                                    <button
                                      type="button"
                                      className="text-xs font-semibold text-stone-500 hover:text-red-700"
                                      onClick={() => updateVariant(vIdx, { promoIds: [] })}
                                    >
                                      Bỏ chọn tất cả
                                    </button>
                                  ) : (
                                    <span className="text-xs text-stone-400">
                                      Chọn 1 hoặc nhiều khuyến mãi
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={() => setOpenPromoMenuIdx(null)}
                                  >
                                    Xong
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Selected promotion tags */}
                            {selectedPromos.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {selectedPromos.map((km) => (
                                  <span
                                    key={km.ma_khuyen_mai}
                                    className="inline-flex items-center gap-1.5 rounded-md border border-brand-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-stone-800"
                                  >
                                    <span className="max-w-[200px] truncate">{km.ten_khuyen_mai}</span>
                                    <strong className="text-red-700">-{km.phan_tram_giam}%</strong>
                                    <button
                                      type="button"
                                      aria-label={`Gỡ ${km.ten_khuyen_mai}`}
                                      className="inline-flex h-4 w-4 items-center justify-center rounded text-stone-400 hover:bg-stone-200 hover:text-stone-700"
                                      onClick={() =>
                                        updateVariant(vIdx, {
                                          promoIds: vPromos.filter((id) => id !== km.ma_khuyen_mai),
                                        })
                                      }
                                    >
                                      <X size={11} />
                                    </button>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Ảnh quy cách */}
                  <div style={{ display: 'grid', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>
                        Ảnh quy cách ({v.imageUrls.length})
                      </span>
                      {v.imageUrls.length > 0 && (
                        <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                          Ảnh đầu tiên là ảnh đại diện
                        </span>
                      )}
                    </div>

                    {v.imageUrls.length > 0 && (
                      <div className="admin-img-grid">
                        {v.imageUrls.map((url, imgIdx) => (
                          <div
                            key={`${url.slice(0, 24)}-${imgIdx}`}
                            className={`admin-img-card${imgIdx === 0 ? ' is-primary' : ''}`}
                          >
                            <button
                              type="button"
                              className="admin-img-thumb dt-zoomable-thumb"
                              onClick={() => setPreviewLightbox({ variantIdx: vIdx, imgIdx })}
                              aria-label={`Phóng to ảnh ${imgIdx + 1}`}
                            >
                              <img src={resolveAssetUrl(url)} alt={`Ảnh ${imgIdx + 1}`} onError={handleImageError} />
                              {imgIdx === 0 && <span className="admin-img-primary-badge">Ảnh chính</span>}
                              <span className="dt-thumb-zoom-hint" aria-hidden="true">
                                <ZoomIn size={13} />
                              </span>
                            </button>
                            <div className="admin-img-actions">
                              {imgIdx > 0 && (
                                <button
                                  type="button"
                                  className="admin-img-action-btn"
                                  onClick={() => handleSetPrimaryVariantImage(vIdx, imgIdx)}
                                >
                                  <Star size={12} /> Chính
                                </button>
                              )}
                              <button
                                type="button"
                                className="admin-img-action-btn is-danger"
                                onClick={() => setConfirmRemoveImg({ variantIdx: vIdx, imgIdx })}
                              >
                                <Trash2 size={12} /> Gỡ
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <label
                      className={`admin-dropzone${draggingVariantIdx === vIdx ? ' is-dragging' : ''}`}
                      style={{ padding: '12px 14px' }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDraggingVariantIdx(vIdx);
                      }}
                      onDragLeave={() => setDraggingVariantIdx(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDraggingVariantIdx(null);
                        void addVariantImageFiles(vIdx, Array.from(e.dataTransfer.files ?? []));
                      }}
                    >
                      <span className="admin-dropzone-icon">
                        <ImagePlus size={18} />
                      </span>
                      <span className="admin-dropzone-title">
                        {uploadingVariantIdx === vIdx
                          ? `Đang tải ảnh vào /images/products/${normalizeSkuFolder(v.sku)}/...`
                          : 'Kéo thả ảnh hoặc bấm để chọn cho quy cách này'}
                      </span>
                      <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                        {normalizeSkuFolder(v.sku)
                          ? `Lưu vào thư mục: /images/products/${normalizeSkuFolder(v.sku)}/`
                          : 'Nhập mã SKU trước khi tải ảnh lên'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        hidden
                        onChange={(e) => {
                          const files = Array.from(e.target.files ?? []);
                          if (files.length > 0) void addVariantImageFiles(vIdx, files);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <div className="admin-url-group">
                      <div className="admin-url-input-wrap">
                        <span className="admin-url-input-icon">
                          <Link2 size={15} />
                        </span>
                        <input
                          className="form-input"
                          placeholder="/images/products/... hoặc https://..."
                          value={urlDrafts[vIdx] ?? ''}
                          onChange={(e) =>
                            setUrlDrafts((prev) => ({ ...prev, [vIdx]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddVariantImageUrl(vIdx);
                            }
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => handleAddVariantImageUrl(vIdx)}
                      >
                        <Plus size={14} /> Thêm URL
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="admin-sticky-col">
          <div className="card admin-card-pad">
            <h3 style={{ margin: 0 }}>Tổng quan &amp; Thuộc tính</h3>
            <div className="admin-kv-list">
              <div className="admin-kv-row">
                <span className="admin-kv-label">Số quy cách</span>
                <span className="admin-kv-value">{variants.length}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Khoảng giá</span>
                <span className="admin-kv-value" style={{ color: 'var(--brand-primary)' }}>
                  {validPrices.length === 0
                    ? '—'
                    : minVariantPrice === maxVariantPrice
                      ? formatVND(minVariantPrice)
                      : `${formatVND(minVariantPrice)} – ${formatVND(maxVariantPrice)}`}
                </span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Tổng tồn kho</span>
                <span className="admin-kv-value">{totalStockAll.toLocaleString('vi-VN')}</span>
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={khongDuong === 1}
                onChange={(e) => setKhongDuong(e.target.checked ? 1 : 0)}
              />
              <span>Sản phẩm không đường</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={hienThi === 1}
                onChange={(e) => setHienThi(e.target.checked ? 1 : 0)}
              />
              <span>Hiển thị trên cửa hàng</span>
            </label>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmRemoveImg !== null}
        title="Gỡ ảnh quy cách?"
        description="Bạn có chắc chắn muốn gỡ ảnh này khỏi quy cách sản phẩm không?"
        confirmLabel="Gỡ ảnh"
        onConfirm={() => {
          if (confirmRemoveImg !== null) {
            setVariants((prev) =>
              prev.map((v, idx) =>
                idx === confirmRemoveImg.variantIdx
                  ? { ...v, imageUrls: v.imageUrls.filter((_, k) => k !== confirmRemoveImg.imgIdx) }
                  : v
              )
            );
          }
          setConfirmRemoveImg(null);
        }}
        onCancel={() => setConfirmRemoveImg(null)}
      />

      {previewLightbox !== null && variants[previewLightbox.variantIdx] && (
        <ImageLightbox
          open
          images={variants[previewLightbox.variantIdx].imageUrls.map((url, idx) => ({
            src: resolveAssetUrl(url),
            alt: `${tenSanPham || 'Sản phẩm'} — ${variants[previewLightbox.variantIdx].ten_quy_cach || `Quy cách #${previewLightbox.variantIdx + 1}`} #${idx + 1}`,
          }))}
          initialIndex={previewLightbox.imgIdx}
          onIndexChange={(idx) =>
            setPreviewLightbox((prev) => (prev ? { ...prev, imgIdx: idx } : null))
          }
          title={`${tenSanPham || 'Sản phẩm'} — ${variants[previewLightbox.variantIdx].ten_quy_cach}`}
          onClose={() => setPreviewLightbox(null)}
        />
      )}
    </form>
  );
};

type CategorySortKey = 'id' | 'name' | 'count';

const CATEGORY_SORT_OPTIONS: SortColumnOption<CategorySortKey>[] = [
  { key: 'id', label: 'Mã danh mục', type: 'number' },
  { key: 'name', label: 'Tên danh mục', type: 'text' },
  { key: 'count', label: 'Số sản phẩm', type: 'number' },
];

export const AdminCategoriesPage: React.FC = () => {
  const { db, deleteCategory, showToast } = useStore();
  const navigate = useNavigate();
  const [sortKey, setSortKey] = useState<CategorySortKey>('id');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: React.ReactNode;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  const sortedCategories = useMemo(() => {
    return db.danh_muc.slice().sort((a, b) => {
      if (sortKey === 'name') return compareValues(a.ten_danh_muc, b.ten_danh_muc, sortDir);
      if (sortKey === 'count') {
        const ca = db.san_pham.filter((p) => p.ma_danh_muc === a.ma_danh_muc).length;
        const cb = db.san_pham.filter((p) => p.ma_danh_muc === b.ma_danh_muc).length;
        return compareValues(ca, cb, sortDir);
      }
      return compareValues(a.ma_danh_muc, b.ma_danh_muc, sortDir);
    });
  }, [db.danh_muc, db.san_pham, sortKey, sortDir]);

  const handleSortCol = (key: CategorySortKey) => {
    const next = toggleSortState(sortKey, sortDir, key);
    setSortKey(next.key);
    setSortDir(next.dir);
  };

  const allSelected =
    db.danh_muc.length > 0 && db.danh_muc.every((c) => selectedIds.includes(c.ma_danh_muc));

  const toggleOne = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    setSelectedIds(allSelected ? [] : db.danh_muc.map((c) => c.ma_danh_muc));
  };

  const requestDeleteOne = (id: number, name: string) => {
    setConfirmState({
      title: 'Xóa danh mục?',
      description: (
        <>
          Bạn có chắc chắn muốn xóa danh mục <strong>{name}</strong> không? (Chỉ xóa được nếu danh mục không còn sản phẩm.)
        </>
      ),
      confirmLabel: 'Xóa danh mục',
      onConfirm: async () => {
        const res = await deleteCategory(id);
        if (!res.ok && res.error) showToast(res.error);
        else setSelectedIds((prev) => prev.filter((x) => x !== id));
        setConfirmState(null);
      },
    });
  };

  const requestBulkDelete = () => {
    setConfirmState({
      title: 'Xóa nhiều danh mục?',
      description: (
        <>
          Bạn có chắc chắn muốn xóa <strong>{selectedIds.length} danh mục</strong> đã chọn không?
        </>
      ),
      confirmLabel: `Xóa ${selectedIds.length} danh mục`,
      onConfirm: async () => {
        const results = await Promise.all(selectedIds.map(id => deleteCategory(id)));
        const errCount = results.filter(r => !r.ok).length;
        if (errCount > 0) {
          showToast(`Không thể xóa ${errCount} danh mục đang chứa sản phẩm.`);
        }
        setSelectedIds([]);
        setConfirmState(null);
      },
    });
  };

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Quản lý danh mục ({db.danh_muc.length})</h1>
          <p className="admin-page-subtitle">Nhấn vào một danh mục để chỉnh sửa thông tin</p>
        </div>
        <div className="admin-page-actions">
          <AdminSortControl
            options={CATEGORY_SORT_OPTIONS}
            sortKey={sortKey}
            sortDir={sortDir}
            onChangeKey={setSortKey}
            onChangeDir={setSortDir}
          />
          <Link to="/admin/quan-ly-danh-muc/them" className="btn btn-primary btn-sm">
            <Plus size={15} /> THÊM DANH MỤC
          </Link>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="admin-bulk-bar">
          <strong>Đã chọn {selectedIds.length} danh mục</strong>
          <div className="admin-bulk-actions">
            <button type="button" className="btn btn-danger btn-sm" onClick={requestBulkDelete}>
              <Trash2 size={14} /> Xóa đã chọn
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedIds([])}>
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      <div className="card table-wrap admin-desktop-table">
        <table className="data-table admin-table">
          <thead>
            <tr>
              <th style={{ width: 42, textAlign: 'center' }}>
                <input
                  type="checkbox"
                  className="admin-check"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="Chọn tất cả danh mục"
                />
              </th>
              <SortableTh
                label="Mã DM"
                sortKey="id"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                style={{ width: 96 }}
              />
              <SortableTh
                label="Tên danh mục"
                sortKey="name"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                style={{ width: 210 }}
              />
              <th>Mô tả</th>
              <SortableTh
                label="Số SP"
                sortKey="count"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                align="center"
                style={{ width: 96 }}
              />
              <th style={{ width: 92, textAlign: 'center' }}>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {sortedCategories.map((c) => {
              const count = db.san_pham.filter((p) => p.ma_danh_muc === c.ma_danh_muc).length;
              return (
                <tr
                  key={c.ma_danh_muc}
                  className="admin-clickable-row"
                  onClick={() => navigate(`/admin/quan-ly-danh-muc/${c.ma_danh_muc}`)}
                >
                  <td style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      className="admin-check"
                      checked={selectedIds.includes(c.ma_danh_muc)}
                      onChange={() => toggleOne(c.ma_danh_muc)}
                      aria-label={`Chọn ${c.ten_danh_muc}`}
                    />
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>#{c.ma_danh_muc}</td>
                  <td><strong>{c.ten_danh_muc}</strong></td>
                  <td style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    <span className="admin-clamp-2">{c.mo_ta || '—'}</span>
                  </td>
                  <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>{count}</td>
                  <td style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                    <div className="admin-action-group" style={{ justifyContent: 'center' }}>
                      <button
                        type="button"
                        className="admin-icon-btn is-danger"
                        title="Xóa danh mục"
                        aria-label={`Xóa ${c.ten_danh_muc}`}
                        onClick={() => requestDeleteOne(c.ma_danh_muc, c.ten_danh_muc)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards for Categories */}
      <div className="admin-mobile-cards">
        <div className="admin-mobile-select-bar">
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input type="checkbox" className="admin-check" checked={allSelected} onChange={toggleAll} />
            <span>Chọn tất cả ({db.danh_muc.length})</span>
          </label>
          {selectedIds.length > 0 && (
            <span style={{ color: 'var(--brand-primary)' }}>Đã chọn: {selectedIds.length}</span>
          )}
        </div>

        {sortedCategories.map((c) => {
          const count = db.san_pham.filter((p) => p.ma_danh_muc === c.ma_danh_muc).length;
          const isSelected = selectedIds.includes(c.ma_danh_muc);
          return (
            <div
              key={c.ma_danh_muc}
              className="card admin-clickable-row"
              onClick={() => navigate(`/admin/quan-ly-danh-muc/${c.ma_danh_muc}`)}
              style={{
                padding: 14,
                display: 'grid',
                gap: 8,
                borderColor: isSelected ? 'var(--brand-primary)' : undefined,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <input
                  type="checkbox"
                  className="admin-check"
                  checked={isSelected}
                  onClick={(e) => e.stopPropagation()}
                  onChange={() => toggleOne(c.ma_danh_muc)}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong>{c.ten_danh_muc}</strong>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    #{c.ma_danh_muc} · {count} sản phẩm
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    requestDeleteOne(c.ma_danh_muc, c.ten_danh_muc);
                  }}
                >
                  Xóa
                </button>
              </div>
              {c.mo_ta && <div className="admin-clamp-2" style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{c.mo_ta}</div>}
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
};

export const AdminCategoryFormPage: React.FC = () => {
  const { categoryId } = useParams<{ categoryId?: string }>();
  const { db, saveCategory, showToast } = useStore();
  const navigate = useNavigate();

  const existing = categoryId
    ? db.danh_muc.find((c) => c.ma_danh_muc === Number(categoryId))
    : undefined;

  const [ten, setTen] = useState(existing?.ten_danh_muc ?? '');
  const [moTa, setMoTa] = useState(existing?.mo_ta ?? '');

  const categoryProducts = useMemo(
    () =>
      existing
        ? db.san_pham.filter((p) => productBelongsToCategory(db, p, existing.ma_danh_muc))
        : [],
    [db, existing]
  );

  const visibleCount = categoryProducts.filter((p) => p.hien_thi === 1).length;
  const hiddenCount = categoryProducts.length - visibleCount;
  const categorySummaries = categoryProducts.map((p) => getProductPriceSummary(db, p.ma_san_pham, false));
  const totalStock = categorySummaries.reduce((sum, s) => sum + s.totalStock, 0);
  const nonZeroMins = categorySummaries.filter((s) => s.variantCount > 0).map((s) => s.minPrice);
  const nonZeroMaxs = categorySummaries.filter((s) => s.variantCount > 0).map((s) => s.maxPrice);
  const minPrice = nonZeroMins.length > 0 ? Math.min(...nonZeroMins) : 0;
  const maxPrice = nonZeroMaxs.length > 0 ? Math.max(...nonZeroMaxs) : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await saveCategory({
      ma_danh_muc: existing?.ma_danh_muc,
      ten_danh_muc: ten,
      mo_ta: moTa,
    });
    if (!res.ok && res.error) {
      showToast(res.error);
      return;
    }
    navigate('/admin/quan-ly-danh-muc');
  };

  return (
    <form onSubmit={handleSubmit} className="admin-page">
      <div className="admin-page-head">
        <div className="admin-page-head-left">
          <Link to="/admin/quan-ly-danh-muc" className="btn btn-outline btn-sm">
            ← Quay lại
          </Link>
          <div>
            <h1>{existing ? `Chi tiết danh mục #${existing.ma_danh_muc}` : 'Thêm danh mục mới'}</h1>
            {existing && (
              <p className="admin-page-subtitle">
                {categoryProducts.length} sản phẩm thuộc danh mục này
              </p>
            )}
          </div>
        </div>
        <div className="admin-page-actions">
          <button type="submit" className="btn btn-primary btn-sm">
            {existing ? 'Lưu thay đổi' : 'Thêm danh mục'}
          </button>
        </div>
      </div>

      <div className="admin-detail-grid">
        <div className="admin-detail-main">
          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Thông tin danh mục</h3>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Tên danh mục *</label>
              <input
                className="form-input"
                required
                placeholder="Nhập tên danh mục"
                value={ten}
                onChange={(e) => setTen(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Mô tả danh mục</label>
              <textarea
                className="form-textarea"
                rows={4}
                placeholder="Nhập mô tả chi tiết cho danh mục"
                value={moTa}
                onChange={(e) => setMoTa(e.target.value)}
              />
            </div>
          </div>

          {existing ? (
            <div className="card admin-card-pad">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, fontSize: '1rem' }}>
                  Sản phẩm thuộc danh mục ({categoryProducts.length})
                </h3>
                <Link to="/admin/quan-ly-san-pham/them" className="btn btn-outline btn-sm">
                  <Plus size={14} /> Thêm sản phẩm
                </Link>
              </div>
              {categoryProducts.length === 0 ? (
                <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  Chưa có sản phẩm nào trong danh mục này.
                </div>
              ) : (
                <>
                  <div className="table-wrap admin-desktop-table">
                    <table className="data-table admin-table">
                      <thead>
                        <tr>
                          <th>Sản phẩm</th>
                          <th style={{ textAlign: 'right' }}>Giá bán</th>
                          <th style={{ textAlign: 'center' }}>Tồn kho</th>
                          <th style={{ textAlign: 'center' }}>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {categoryProducts.map((sp) => {
                          const summary = getProductPriceSummary(db, sp.ma_san_pham, false);
                          const priceLabel =
                            summary.variantCount === 0
                              ? '—'
                              : summary.minPrice === summary.maxPrice
                                ? formatVND(summary.minPrice)
                                : `${formatVND(summary.minPrice)} – ${formatVND(summary.maxPrice)}`;
                          return (
                            <tr
                              key={sp.ma_san_pham}
                              className="admin-clickable-row"
                              onClick={() => navigate(`/admin/quan-ly-san-pham/${sp.ma_san_pham}`)}
                            >
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                  <img
                                    src={getProductPrimaryImage(db, sp.ma_san_pham)}
                                    alt={sp.ten_san_pham}
                                    onError={handleImageError}
                                    style={{ width: 38, height: 38, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
                                  />
                                  <div style={{ minWidth: 0 }}>
                                    <strong className="admin-clamp-2" style={{ fontSize: '0.86rem' }}>
                                      {sp.ten_san_pham}
                                    </strong>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                      {summary.variantCount} quy cách · {sp.slug}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                <strong>{priceLabel}</strong>
                              </td>
                              <td style={{ textAlign: 'center' }}>{summary.totalStock}</td>
                              <td style={{ textAlign: 'center' }}>
                                <AdminStatusBadge
                                  label={sp.hien_thi === 1 ? 'Đang bán' : 'Đang ẩn'}
                                  tone={sp.hien_thi === 1 ? 'success' : 'neutral'}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="admin-mobile-cards">
                    {categoryProducts.map((sp) => {
                      const summary = getProductPriceSummary(db, sp.ma_san_pham, false);
                      const priceLabel =
                        summary.variantCount === 0
                          ? '—'
                          : summary.minPrice === summary.maxPrice
                            ? formatVND(summary.minPrice)
                            : `${formatVND(summary.minPrice)} – ${formatVND(summary.maxPrice)}`;
                      return (
                        <div
                          key={sp.ma_san_pham}
                          className="card admin-clickable-row"
                          onClick={() => navigate(`/admin/quan-ly-san-pham/${sp.ma_san_pham}`)}
                          style={{ padding: 10, display: 'flex', gap: 10, alignItems: 'center' }}
                        >
                          <img
                            src={getProductPrimaryImage(db, sp.ma_san_pham)}
                            alt={sp.ten_san_pham}
                            onError={handleImageError}
                            style={{ width: 44, height: 44, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }}
                          />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <strong className="admin-clamp-2" style={{ fontSize: '0.85rem' }}>
                              {sp.ten_san_pham}
                            </strong>
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                              {priceLabel} • Tồn: {summary.totalStock} ({summary.variantCount} QC)
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="card admin-card-pad">
              <h3 style={{ margin: 0, fontSize: '1rem' }}>
                Danh mục hiện có ({db.danh_muc.length})
              </h3>
              <div className="admin-mini-list">
                {db.danh_muc.map((c) => {
                  const count = db.san_pham.filter((p) =>
                    productBelongsToCategory(db, p, c.ma_danh_muc)
                  ).length;
                  return (
                    <Link
                      key={c.ma_danh_muc}
                      to={`/admin/quan-ly-danh-muc/${c.ma_danh_muc}`}
                      className="admin-mini-item"
                    >
                      <div>
                        <strong>{c.ten_danh_muc}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {c.mo_ta || 'Chưa có mô tả'}
                        </div>
                      </div>
                      <span className="badge badge-green">{count} SP</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="admin-sticky-col">
          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Tổng quan danh mục</h3>
            <div className="admin-kv-list">
              <div className="admin-kv-row">
                <span className="admin-kv-label">Mã danh mục</span>
                <span className="admin-kv-value">{existing ? `#${existing.ma_danh_muc}` : 'Tạo tự động'}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Tổng sản phẩm</span>
                <span className="admin-kv-value">{existing ? categoryProducts.length : 0}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Đang bán / Đang ẩn</span>
                <span className="admin-kv-value">
                  {visibleCount} / {hiddenCount}
                </span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Tổng tồn kho</span>
                <span className="admin-kv-value">{totalStock.toLocaleString('vi-VN')}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Khoảng giá</span>
                <span className="admin-kv-value">
                  {categoryProducts.length > 0
                    ? `${formatVND(minPrice)} – ${formatVND(maxPrice)}`
                    : '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>
              {existing ? 'Thao tác nhanh' : 'Gợi ý tạo danh mục'}
            </h3>
            {existing ? (
              <div style={{ display: 'grid', gap: 8 }}>
                <Link
                  to={`/?danh_muc=${existing.ma_danh_muc}`}
                  className="btn btn-outline btn-sm"
                  style={{ width: '100%' }}
                >
                  Xem danh mục trên cửa hàng
                </Link>
                <Link
                  to="/admin/quan-ly-san-pham/them"
                  className="btn btn-outline btn-sm"
                  style={{ width: '100%' }}
                >
                  + Thêm sản phẩm mới
                </Link>
              </div>
            ) : (
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                Đặt tên danh mục ngắn gọn, rõ ràng (VD: Yến sào, Rong nho, Quà biếu cao cấp) và bổ sung mô tả ngắn để hiển thị tốt trên bộ lọc cửa hàng.
              </div>
            )}
          </div>
        </div>
      </div>
    </form>
  );
};

type PromoStatusKey = 'active' | 'upcoming' | 'expired';

interface PromoStatusInfo {
  key: PromoStatusKey;
  label: string;
  sublabel: string;
  progressPct: number;
}

function formatDurationText(ms: number): string {
  if (ms <= 0) return 'Chưa hợp lệ';
  const totalMinutes = Math.round(ms / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return hours > 0 ? `${days} ngày ${hours} giờ` : `${days} ngày`;
  if (hours > 0) return minutes > 0 ? `${hours} giờ ${minutes} phút` : `${hours} giờ`;
  return `${Math.max(1, minutes)} phút`;
}

function getPromotionStatusInfo(km: { ngay_bat_dau: string; ngay_ket_thuc: string }): PromoStatusInfo {
  const now = Date.now();
  const start = parsePromotionDateTime(km.ngay_bat_dau, false);
  const end = parsePromotionDateTime(km.ngay_ket_thuc, true);

  if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
    return { key: 'expired', label: 'Chưa hợp lệ', sublabel: 'Kiểm tra lại thời gian', progressPct: 0 };
  }

  if (now < start) {
    return {
      key: 'upcoming',
      label: 'Sắp diễn ra',
      sublabel: `Bắt đầu sau ${formatDurationText(start - now)}`,
      progressPct: 0,
    };
  }
  if (now > end) {
    return {
      key: 'expired',
      label: 'Đã kết thúc',
      sublabel: 'Hết thời gian áp dụng',
      progressPct: 100,
    };
  }

  const totalMs = Math.max(60000, end - start);
  const elapsedMs = Math.max(0, now - start);
  const progressPct = Math.min(100, Math.max(6, Math.round((elapsedMs / totalMs) * 100)));
  return {
    key: 'active',
    label: 'Đang chạy',
    sublabel: `Còn ${formatDurationText(end - now)}`,
    progressPct,
  };
}

function formatInputDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

type PromoSortKey = 'name' | 'discount' | 'end' | 'status' | 'variants';

const PROMO_SORT_OPTIONS: SortColumnOption<PromoSortKey>[] = [
  { key: 'name', label: 'Tên chương trình', type: 'text' },
  { key: 'discount', label: 'Mức giảm (%)', type: 'number' },
  { key: 'end', label: 'Ngày kết thúc', type: 'date' },
  { key: 'status', label: 'Trạng thái', type: 'text' },
  { key: 'variants', label: 'Quy cách áp dụng', type: 'number' },
];

export const AdminPromotionsPage: React.FC = () => {
  const { db, deletePromotion } = useStore();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PromoStatusKey>('ALL');
  const [sortKey, setSortKey] = useState<PromoSortKey>('end');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: React.ReactNode;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  const enrichedPromos = useMemo(() => {
    return db.khuyen_mai.map((km) => {
      const status = getPromotionStatusInfo(km);
      const linkedVariantIds = db.quy_cach_khuyen_mai
        .filter((l) => l.ma_khuyen_mai === km.ma_khuyen_mai)
        .map((l) => l.ma_quy_cach);
      const linkedVariantSet = new Set(linkedVariantIds);
      const linkedVariants = db.quy_cach.filter((qc) => linkedVariantSet.has(qc.ma_quy_cach));
      const linkedProductIdSet = new Set(linkedVariants.map((qc) => qc.ma_san_pham));
      const linkedProducts = db.san_pham.filter((p) => linkedProductIdSet.has(p.ma_san_pham));
      return {
        km,
        status,
        linkedVariantIds,
        linkedVariants,
        linkedProducts,
      };
    });
  }, [db.khuyen_mai, db.quy_cach_khuyen_mai, db.quy_cach, db.san_pham]);

  const stats = useMemo(() => {
    let activeCount = 0;
    let upcomingCount = 0;
    let expiredCount = 0;
    const activeVariantIds = new Set<number>();

    for (const item of enrichedPromos) {
      if (item.status.key === 'active') {
        activeCount += 1;
        item.linkedVariantIds.forEach((id) => activeVariantIds.add(id));
      } else if (item.status.key === 'upcoming') {
        upcomingCount += 1;
      } else {
        expiredCount += 1;
      }
    }
    return {
      total: enrichedPromos.length,
      activeCount,
      upcomingCount,
      expiredCount,
      activeVariantsCount: activeVariantIds.size,
    };
  }, [enrichedPromos]);

  const filteredPromos = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enrichedPromos.filter(({ km, status }) => {
      if (statusFilter !== 'ALL' && status.key !== statusFilter) return false;
      if (q) {
        const hay = `#${km.ma_khuyen_mai} ${km.ten_khuyen_mai} ${km.phan_tram_giam}%`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.slice().sort((a, b) => {
      if (sortKey === 'name') return compareValues(a.km.ten_khuyen_mai, b.km.ten_khuyen_mai, sortDir);
      if (sortKey === 'discount') return compareValues(a.km.phan_tram_giam, b.km.phan_tram_giam, sortDir);
      if (sortKey === 'variants') return compareValues(a.linkedVariants.length, b.linkedVariants.length, sortDir);
      if (sortKey === 'status') return compareValues(a.status.label, b.status.label, sortDir);
      return compareValues(a.km.ngay_ket_thuc, b.km.ngay_ket_thuc, sortDir);
    });
  }, [enrichedPromos, search, statusFilter, sortKey, sortDir]);

  const handleSortCol = (key: PromoSortKey) => {
    const next = toggleSortState(sortKey, sortDir, key);
    setSortKey(next.key);
    setSortDir(next.dir);
  };

  const allSelected =
    filteredPromos.length > 0 &&
    filteredPromos.every((item) => selectedIds.includes(item.km.ma_khuyen_mai));

  const toggleOne = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    setSelectedIds(allSelected ? [] : filteredPromos.map((item) => item.km.ma_khuyen_mai));
  };

  const handleDuplicate = (item: (typeof enrichedPromos)[number]) => {
    navigate('/admin/khuyen-mai/them', {
      state: {
        cloneFrom: {
          ten_khuyen_mai: `${item.km.ten_khuyen_mai} (Bản sao)`,
          phan_tram_giam: item.km.phan_tram_giam,
          ngay_bat_dau: item.km.ngay_bat_dau,
          ngay_ket_thuc: item.km.ngay_ket_thuc,
          variantIds: item.linkedVariantIds,
        },
      },
    });
  };

  const requestDeleteOne = (id: number, name: string) => {
    setConfirmState({
      title: 'Xóa chương trình khuyến mãi?',
      description: (
        <>
          Bạn có chắc chắn muốn xóa khuyến mãi <strong>{name}</strong> không? Các sản phẩm đang áp dụng sẽ trở về giá gốc.
        </>
      ),
      confirmLabel: 'Xóa khuyến mãi',
      onConfirm: () => {
        deletePromotion(id);
        setSelectedIds((prev) => prev.filter((x) => x !== id));
        setConfirmState(null);
      },
    });
  };

  const requestBulkDelete = () => {
    setConfirmState({
      title: 'Xóa nhiều khuyến mãi?',
      description: (
        <>
          Bạn có chắc chắn muốn xóa <strong>{selectedIds.length} chương trình khuyến mãi</strong> đã chọn không?
        </>
      ),
      confirmLabel: `Xóa ${selectedIds.length} KM`,
      onConfirm: () => {
        selectedIds.forEach((id) => deletePromotion(id));
        setSelectedIds([]);
        setConfirmState(null);
      },
    });
  };

  const statusTabs: { key: 'ALL' | PromoStatusKey; label: string; count: number }[] = [
    { key: 'ALL', label: 'Tất cả', count: stats.total },
    { key: 'active', label: 'Đang chạy', count: stats.activeCount },
    { key: 'upcoming', label: 'Sắp diễn ra', count: stats.upcomingCount },
    { key: 'expired', label: 'Đã kết thúc', count: stats.expiredCount },
  ];

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Quản lý khuyến mãi</h1>
          <p className="admin-page-subtitle">
            Theo dõi tiến độ chiến dịch, lọc theo trạng thái và quản lý sản phẩm áp dụng ưu đãi
          </p>
        </div>
        <div className="admin-page-actions">
          <Link to="/admin/khuyen-mai/them" className="btn btn-primary btn-sm">
            <Plus size={15} /> Thêm khuyến mãi
          </Link>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="admin-promo-stats">
        <div className="admin-promo-stat-card">
          <span className="admin-promo-stat-icon is-neutral">
            <Tag size={18} />
          </span>
          <div>
            <div className="admin-promo-stat-label">Tổng chương trình</div>
            <strong className="admin-promo-stat-value">{stats.total}</strong>
          </div>
        </div>
        <div className="admin-promo-stat-card">
          <span className="admin-promo-stat-icon is-active">
            <CheckCircle2 size={18} />
          </span>
          <div>
            <div className="admin-promo-stat-label">Đang áp dụng</div>
            <strong className="admin-promo-stat-value" style={{ color: '#006837' }}>
              {stats.activeCount}
            </strong>
          </div>
        </div>
        <div className="admin-promo-stat-card">
          <span className="admin-promo-stat-icon is-upcoming">
            <Clock size={18} />
          </span>
          <div>
            <div className="admin-promo-stat-label">Sắp diễn ra</div>
            <strong className="admin-promo-stat-value" style={{ color: '#b45309' }}>
              {stats.upcomingCount}
            </strong>
          </div>
        </div>
        <div className="admin-promo-stat-card">
          <span className="admin-promo-stat-icon is-promo">
            <Percent size={18} />
          </span>
          <div>
            <div className="admin-promo-stat-label">Quy cách đang KM</div>
            <strong className="admin-promo-stat-value">{stats.activeVariantsCount}</strong>
          </div>
        </div>
      </div>

      {/* Search, Status Tabs & Sort Toolbar */}
      <div className="card admin-promo-toolbar">
        <div className="admin-promo-tabs" role="tablist" aria-label="Lọc theo trạng thái khuyến mãi">
          {statusTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.key}
              className={`admin-promo-tab ${statusFilter === tab.key ? 'active' : ''}`}
              onClick={() => setStatusFilter(tab.key)}
            >
              <span>{tab.label}</span>
              <span className="admin-promo-tab-count">{tab.count}</span>
            </button>
          ))}
        </div>

        <div className="admin-promo-controls">
          <div className="admin-promo-search">
            <Search size={15} />
            <input
              type="text"
              placeholder="Tìm tên chương trình hoặc #mã..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                className="admin-promo-search-clear"
                aria-label="Xóa từ khóa"
                onClick={() => setSearch('')}
              >
                <X size={14} />
              </button>
            )}
          </div>
          <AdminSortControl
            options={PROMO_SORT_OPTIONS}
            sortKey={sortKey}
            sortDir={sortDir}
            onChangeKey={setSortKey}
            onChangeDir={setSortDir}
          />
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="admin-bulk-bar">
          <strong>Đã chọn {selectedIds.length} khuyến mãi</strong>
          <div className="admin-bulk-actions">
            <button type="button" className="btn btn-danger btn-sm" onClick={requestBulkDelete}>
              <Trash2 size={14} /> Xóa đã chọn
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedIds([])}>
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {filteredPromos.length === 0 ? (
        <div className="card admin-promo-empty">
          <Tag size={28} />
          <strong>Không tìm thấy chương trình khuyến mãi phù hợp</strong>
          <p>Thử thay đổi bộ lọc trạng thái, từ khóa tìm kiếm hoặc tạo mới chương trình ưu đãi.</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            {(search || statusFilter !== 'ALL') && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('ALL');
                }}
              >
                Xóa bộ lọc
              </button>
            )}
            <Link to="/admin/khuyen-mai/them" className="btn btn-primary btn-sm">
              <Plus size={14} /> Thêm khuyến mãi
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="card table-wrap admin-desktop-table">
            <table className="data-table admin-table">
              <thead>
                <tr>
                  <th style={{ width: 42, textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      className="admin-check"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Chọn tất cả khuyến mãi"
                    />
                  </th>
                  <SortableTh
                    label="Chương trình khuyến mãi"
                    sortKey="name"
                    activeKey={sortKey}
                    direction={sortDir}
                    onSort={handleSortCol}
                  />
                  <SortableTh
                    label="Mức giảm"
                    sortKey="discount"
                    activeKey={sortKey}
                    direction={sortDir}
                    onSort={handleSortCol}
                    align="center"
                    style={{ width: 108 }}
                  />
                  <SortableTh
                    label="Thời gian & tiến độ"
                    sortKey="end"
                    activeKey={sortKey}
                    direction={sortDir}
                    onSort={handleSortCol}
                    style={{ width: 275 }}
                  />
                  <SortableTh
                    label="Trạng thái"
                    sortKey="status"
                    activeKey={sortKey}
                    direction={sortDir}
                    onSort={handleSortCol}
                    align="center"
                    style={{ width: 136 }}
                  />
                  <SortableTh
                    label="Quy cách áp dụng"
                    sortKey="variants"
                    activeKey={sortKey}
                    direction={sortDir}
                    onSort={handleSortCol}
                    style={{ width: 175 }}
                  />
                  <th style={{ width: 126, textAlign: 'center' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredPromos.map((item) => {
                  const { km, status, linkedVariants, linkedProducts } = item;
                  const previewImgs = linkedProducts.slice(0, 3);
                  const extraCount = Math.max(0, linkedProducts.length - previewImgs.length);
                  return (
                    <tr
                      key={km.ma_khuyen_mai}
                      className="admin-clickable-row"
                      onClick={() => navigate(`/admin/khuyen-mai/${km.ma_khuyen_mai}`)}
                    >
                      <td style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          className="admin-check"
                          checked={selectedIds.includes(km.ma_khuyen_mai)}
                          onChange={() => toggleOne(km.ma_khuyen_mai)}
                          aria-label={`Chọn ${km.ten_khuyen_mai}`}
                        />
                      </td>
                      <td>
                        <div className="admin-promo-name-cell">
                          <span className="admin-promo-code">#{km.ma_khuyen_mai}</span>
                          <strong className="admin-clamp-2">{km.ten_khuyen_mai}</strong>
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className="admin-promo-discount-pill">-{km.phan_tram_giam}%</span>
                      </td>
                      <td>
                        <div className="admin-promo-schedule">
                          <span className="admin-promo-dates">
                            <Calendar size={13} />
                            {formatDateTime(km.ngay_bat_dau)} → {formatDateTime(km.ngay_ket_thuc)}
                          </span>
                          <div className="admin-promo-progress-row">
                            <div className="admin-promo-progress-track">
                              <div
                                className={`admin-promo-progress-fill is-${status.key}`}
                                style={{ width: `${status.progressPct}%` }}
                              />
                            </div>
                            <span className="admin-promo-sublabel">{status.sublabel}</span>
                          </div>
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={`admin-promo-status-badge is-${status.key}`}>
                          {status.label}
                        </span>
                      </td>
                      <td>
                        {linkedVariants.length === 0 ? (
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Chưa gắn quy cách</span>
                        ) : (
                          <div className="admin-promo-sp-stack">
                            <div className="admin-promo-avatars">
                              {previewImgs.map((sp) => (
                                <img
                                  key={sp.ma_san_pham}
                                  src={getProductPrimaryImage(db, sp.ma_san_pham)}
                                  alt={sp.ten_san_pham}
                                  title={sp.ten_san_pham}
                                  onError={handleImageError}
                                />
                              ))}
                              {extraCount > 0 && (
                                <span className="admin-promo-avatar-more">+{extraCount}</span>
                              )}
                            </div>
                            <span className="admin-promo-sp-count">
                              {linkedVariants.length} QC · {linkedProducts.length} SP
                            </span>
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                        <div className="admin-action-group" style={{ justifyContent: 'center' }}>
                          <button
                            type="button"
                            className="admin-icon-btn"
                            title="Chỉnh sửa khuyến mãi"
                            aria-label={`Sửa ${km.ten_khuyen_mai}`}
                            onClick={() => navigate(`/admin/khuyen-mai/${km.ma_khuyen_mai}`)}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="admin-icon-btn"
                            title="Nhân bản chương trình"
                            aria-label={`Nhân bản ${km.ten_khuyen_mai}`}
                            onClick={() => handleDuplicate(item)}
                          >
                            <Copy size={14} />
                          </button>
                          <button
                            type="button"
                            className="admin-icon-btn is-danger"
                            title="Xóa khuyến mãi"
                            aria-label={`Xóa ${km.ten_khuyen_mai}`}
                            onClick={() => requestDeleteOne(km.ma_khuyen_mai, km.ten_khuyen_mai)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards for Promotions */}
          <div className="admin-mobile-cards">
            <div className="admin-mobile-select-bar">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" className="admin-check" checked={allSelected} onChange={toggleAll} />
                <span>Chọn tất cả ({filteredPromos.length})</span>
              </label>
              {selectedIds.length > 0 && (
                <span style={{ color: 'var(--brand-primary)' }}>Đã chọn: {selectedIds.length}</span>
              )}
            </div>

            {filteredPromos.map((item) => {
              const { km, status, linkedVariants, linkedProducts } = item;
              const isSelected = selectedIds.includes(km.ma_khuyen_mai);
              return (
                <div
                  key={km.ma_khuyen_mai}
                  className="card admin-clickable-row admin-promo-mobile-card"
                  onClick={() => navigate(`/admin/khuyen-mai/${km.ma_khuyen_mai}`)}
                  style={{ borderColor: isSelected ? 'var(--brand-primary)' : undefined }}
                >
                  <div className="admin-promo-mobile-top">
                    <input
                      type="checkbox"
                      className="admin-check"
                      style={{ marginTop: 3 }}
                      checked={isSelected}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => toggleOne(km.ma_khuyen_mai)}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                        <span className="admin-promo-code">#{km.ma_khuyen_mai}</span>
                        <span className={`admin-promo-status-badge is-${status.key}`}>
                          {status.label}
                        </span>
                      </div>
                      <strong className="admin-clamp-2">{km.ten_khuyen_mai}</strong>
                    </div>
                    <span className="admin-promo-discount-pill">-{km.phan_tram_giam}%</span>
                  </div>

                  <div className="admin-promo-mobile-meta">
                    <span className="admin-promo-dates">
                      <Calendar size={13} />
                      {formatDateTime(km.ngay_bat_dau)} → {formatDateTime(km.ngay_ket_thuc)}
                    </span>
                    <span className="admin-promo-sublabel">
                      {status.sublabel} · {linkedVariants.length} QC ({linkedProducts.length} SP)
                    </span>
                  </div>

                  <div className="admin-promo-progress-track">
                    <div
                      className={`admin-promo-progress-fill is-${status.key}`}
                      style={{ width: `${status.progressPct}%` }}
                    />
                  </div>

                  <div className="admin-promo-mobile-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => handleDuplicate(item)}
                    >
                      <Copy size={13} /> Nhân bản
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => requestDeleteOne(km.ma_khuyen_mai, km.ten_khuyen_mai)}
                    >
                      <Trash2 size={13} /> Xóa
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
};

interface ClonePromoState {
  cloneFrom?: {
    ten_khuyen_mai: string;
    phan_tram_giam: number;
    ngay_bat_dau: string;
    ngay_ket_thuc: string;
    variantIds: number[];
  };
}

export const AdminPromotionFormPage: React.FC = () => {
  const { promoId } = useParams<{ promoId?: string }>();
  const location = useLocation();
  const cloneFrom = (location.state as ClonePromoState | null)?.cloneFrom;
  const { db, savePromotion, deletePromotion, showToast } = useStore();
  const navigate = useNavigate();

  const existing = promoId
    ? db.khuyen_mai.find((km) => km.ma_khuyen_mai === Number(promoId))
    : undefined;

  const defaultStartStr = useMemo(() => formatInputDate(new Date()), []);
  const defaultEndStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 13);
    return formatInputDate(d);
  }, []);

  const initialVariantIds = useMemo(() => {
    if (existing) {
      return db.quy_cach_khuyen_mai
        .filter((l) => l.ma_khuyen_mai === existing.ma_khuyen_mai)
        .map((l) => l.ma_quy_cach);
    }
    if (cloneFrom?.variantIds) return cloneFrom.variantIds;
    return [];
  }, [db.quy_cach_khuyen_mai, existing, cloneFrom]);

  const [ten, setTen] = useState(existing?.ten_khuyen_mai ?? cloneFrom?.ten_khuyen_mai ?? '');
  const [phanTram, setPhanTram] = useState(existing?.phan_tram_giam ?? cloneFrom?.phan_tram_giam ?? 10);
  const [batDau, setBatDau] = useState(
    (existing?.ngay_bat_dau ?? cloneFrom?.ngay_bat_dau ?? defaultStartStr).slice(0, 10)
  );
  const [ketThuc, setKetThuc] = useState(
    (existing?.ngay_ket_thuc ?? cloneFrom?.ngay_ket_thuc ?? defaultEndStr).slice(0, 10)
  );
  const [selectedVariantIds, setSelectedVariantIds] = useState<number[]>(initialVariantIds);

  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerCat, setPickerCat] = useState<string>('ALL');
  const [onlySelected, setOnlySelected] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const selectedSet = useMemo(() => new Set(selectedVariantIds), [selectedVariantIds]);

  const selectedProductCount = useMemo(() => {
    const prodIds = new Set(
      db.quy_cach.filter((qc) => selectedSet.has(qc.ma_quy_cach)).map((qc) => qc.ma_san_pham)
    );
    return prodIds.size;
  }, [db.quy_cach, selectedSet]);

  const groupedPickerProducts = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return db.san_pham
      .map((sp) => {
        if (pickerCat !== 'ALL' && !productBelongsToCategory(db, sp, Number(pickerCat))) return null;
        const allVariants = getProductVariants(db, sp.ma_san_pham, false);
        const matchedVariants = allVariants.filter((v) => {
          if (onlySelected && !selectedSet.has(v.ma_quy_cach)) return false;
          if (!q) return true;
          const hay = `${sp.ten_san_pham} ${sp.thuong_hieu ?? ''} ${v.ten_quy_cach} ${v.sku}`.toLowerCase();
          return hay.includes(q);
        });
        if (matchedVariants.length === 0) return null;
        return { sp, variants: matchedVariants };
      })
      .filter((g): g is { sp: (typeof db.san_pham)[number]; variants: ReturnType<typeof getProductVariants> } => Boolean(g));
  }, [db, pickerSearch, pickerCat, onlySelected, selectedSet]);

  const filteredVariantIds = useMemo(
    () => groupedPickerProducts.flatMap((g) => g.variants.map((v) => v.ma_quy_cach)),
    [groupedPickerProducts]
  );

  const toggleVariant = (maQuyCach: number) => {
    setSelectedVariantIds((prev) =>
      prev.includes(maQuyCach) ? prev.filter((id) => id !== maQuyCach) : [...prev, maQuyCach]
    );
  };

  const toggleProductAllVariants = (variantIds: number[]) => {
    const allChecked = variantIds.every((id) => selectedSet.has(id));
    setSelectedVariantIds((prev) => {
      if (allChecked) {
        const removeSet = new Set(variantIds);
        return prev.filter((id) => !removeSet.has(id));
      }
      const next = new Set(prev);
      variantIds.forEach((id) => next.add(id));
      return Array.from(next);
    });
  };

  const selectAllFiltered = () => {
    setSelectedVariantIds((prev) => {
      const next = new Set(prev);
      filteredVariantIds.forEach((id) => next.add(id));
      return Array.from(next);
    });
  };

  const clearAllSelected = () => {
    setSelectedVariantIds([]);
  };

  const applyDurationPreset = (preset: 1 | 7 | 14 | 30 | 'month_end') => {
    const startMs = parsePromotionDateTime(batDau || defaultStartStr, false);
    const base = Number.isNaN(startMs) ? new Date() : new Date(startMs);
    if (!batDau) setBatDau(defaultStartStr);
    if (preset === 'month_end') base.setMonth(base.getMonth() + 1, 0);
    else base.setDate(base.getDate() + preset - 1);
    setKetThuc(formatInputDate(base));
  };

  const normalizedStartSql = normalizeSqlDateTime(batDau, false);
  const normalizedEndSql = normalizeSqlDateTime(ketThuc, true);
  const statusInfo = getPromotionStatusInfo({
    ngay_bat_dau: normalizedStartSql,
    ngay_ket_thuc: normalizedEndSql,
  });
  const startMs = parsePromotionDateTime(normalizedStartSql, false);
  const endMs = parsePromotionDateTime(normalizedEndSql, true);
  const dateInvalid = Boolean(batDau && ketThuc && !Number.isNaN(startMs) && !Number.isNaN(endMs) && startMs > endMs);
  const durationLabel = useMemo(() => {
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) return 'Chưa hợp lệ';
    return `${Math.round((endMs - startMs + 1000) / 86400000)} ngày`;
  }, [startMs, endMs]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await savePromotion({
      ma_khuyen_mai: existing?.ma_khuyen_mai,
      ten_khuyen_mai: ten,
      phan_tram_giam: Number(phanTram),
      ngay_bat_dau: batDau,
      ngay_ket_thuc: ketThuc,
      variantIds: selectedVariantIds,
    });
    if (!res.ok && res.error) {
      showToast(res.error);
      return;
    }
    navigate('/admin/khuyen-mai');
  };

  const discountPresets = [5, 10, 15, 20, 25, 30, 50];
  const discountRate = 1 - Math.min(99, Math.max(0, Number(phanTram) || 0)) / 100;

  return (
    <form onSubmit={handleSubmit} className="admin-page">
      <div className="admin-page-head">
        <div className="admin-page-head-left">
          <Link to="/admin/khuyen-mai" className="btn btn-outline btn-sm">
            ← Quay lại
          </Link>
          <div>
            <h1>
              {existing ? `Chỉnh sửa khuyến mãi #${existing.ma_khuyen_mai}` : 'Tạo chương trình khuyến mãi'}
            </h1>
            <p className="admin-page-subtitle">
              {selectedVariantIds.length > 0
                ? `Đang chọn ${selectedVariantIds.length} quy cách (${selectedProductCount} sản phẩm) áp dụng ưu đãi -${Number(phanTram) || 0}%`
                : 'Thiết lập mức giảm, thời gian chạy và chọn trực tiếp từng quy cách áp dụng'}
            </p>
          </div>
        </div>
        <div className="admin-page-actions">
          <Link to="/admin/khuyen-mai" className="btn btn-outline btn-sm">
            Hủy
          </Link>
          <button type="submit" className="btn btn-primary btn-sm" disabled={dateInvalid}>
            {existing ? 'Lưu thay đổi' : 'Tạo khuyến mãi'}
          </button>
        </div>
      </div>

      <div className="admin-detail-grid">
        <div className="admin-detail-main">
          {/* Card 1: Thông tin cơ bản & Mức giảm */}
          <div className="card admin-card-pad">
            <div className="admin-promo-section-head">
              <h3>1. Thông tin chương trình &amp; mức giảm</h3>
              <span className={`admin-promo-status-badge is-${statusInfo.key}`}>
                {statusInfo.label}
              </span>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Tên chương trình khuyến mãi *</label>
              <input
                className="form-input"
                required
                placeholder="VD: Ưu đãi Cuối Năm DTNest -15%"
                value={ten}
                onChange={(e) => setTen(e.target.value)}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Phần trăm giảm giá (1% – 99%) *</label>
              <div className="admin-promo-discount-row">
                <div className="admin-promo-percent-input-wrap">
                  <input
                    type="number"
                    min={1}
                    max={99}
                    required
                    className="form-input"
                    value={phanTram}
                    onChange={(e) => setPhanTram(Number(e.target.value))}
                  />
                  <span className="admin-promo-percent-suffix">%</span>
                </div>
                <div className="admin-promo-presets" role="group" aria-label="Chọn nhanh phần trăm giảm">
                  {discountPresets.map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      className={`admin-promo-preset-btn ${Number(phanTram) === pct ? 'active' : ''}`}
                      onClick={() => setPhanTram(pct)}
                    >
                      -{pct}%
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="promo-start">Ngày bắt đầu *</label>
                <input
                  id="promo-start"
                  type="date"
                  required
                  className="form-input"
                  value={batDau}
                  onChange={(e) => setBatDau(e.target.value)}
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="promo-end">Áp dụng đến hết ngày *</label>
                <input
                  id="promo-end"
                  type="date"
                  min={batDau}
                  required
                  className="form-input"
                  value={ketThuc}
                  onChange={(e) => setKetThuc(e.target.value)}
                />
              </div>
            </div>

            <div className="admin-promo-duration-bar">
              <span className="admin-promo-duration-label">Chọn nhanh thời lượng:</span>
              <div className="admin-promo-presets">
                <button type="button" className="admin-promo-preset-btn" onClick={() => applyDurationPreset(1)}>
                  1 ngày
                </button>
                <button type="button" className="admin-promo-preset-btn" onClick={() => applyDurationPreset(7)}>
                  7 ngày
                </button>
                <button type="button" className="admin-promo-preset-btn" onClick={() => applyDurationPreset(14)}>
                  14 ngày
                </button>
                <button type="button" className="admin-promo-preset-btn" onClick={() => applyDurationPreset(30)}>
                  30 ngày
                </button>
                <button type="button" className="admin-promo-preset-btn" onClick={() => applyDurationPreset('month_end')}>
                  Hết tháng này
                </button>
              </div>
            </div>

            {dateInvalid && (
              <div className="admin-promo-error-banner">
                Ngày kết thúc phải trùng hoặc sau ngày bắt đầu.
              </div>
            )}
          </div>

          {/* Card 2: Chọn Quy cách áp dụng trực tiếp (quy_cach_khuyen_mai) */}
          <div className="card admin-card-pad">
            <div className="admin-promo-section-head">
              <div>
                <h3>
                  2. Quy cách áp dụng ({selectedVariantIds.length}/{db.quy_cach.length} quy cách)
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Chọn chi tiết từng quy cách (SKU) áp dụng khuyến mãi — có thể chọn riêng từng hũ lẻ, lốc hay hộp quà
                </p>
              </div>
              <div className="admin-promo-picker-bulk">
                <button type="button" className="btn btn-outline btn-sm" onClick={selectAllFiltered}>
                  Chọn tất cả ({filteredVariantIds.length} QC)
                </button>
                {selectedVariantIds.length > 0 && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={clearAllSelected}>
                    Bỏ chọn hết
                  </button>
                )}
              </div>
            </div>

            <div className="admin-promo-picker-filters">
              <div className="admin-promo-search" style={{ flex: 1 }}>
                <Search size={15} />
                <input
                  type="text"
                  placeholder="Tìm theo tên sản phẩm, quy cách hoặc mã SKU..."
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                />
                {pickerSearch && (
                  <button
                    type="button"
                    className="admin-promo-search-clear"
                    aria-label="Xóa từ khóa"
                    onClick={() => setPickerSearch('')}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              <select
                className="form-input admin-promo-sort"
                value={pickerCat}
                onChange={(e) => setPickerCat(e.target.value)}
                aria-label="Lọc theo danh mục"
              >
                <option value="ALL">Tất cả danh mục</option>
                {db.danh_muc.map((c) => (
                  <option key={c.ma_danh_muc} value={String(c.ma_danh_muc)}>
                    {c.ten_danh_muc}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={`admin-promo-preset-btn ${onlySelected ? 'active' : ''}`}
                onClick={() => setOnlySelected((v) => !v)}
              >
                Đã chọn ({selectedVariantIds.length})
              </button>
            </div>

            {groupedPickerProducts.length === 0 ? (
              <div style={{ padding: '24px 12px', textAlign: 'center', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                Không có quy cách nào khớp với bộ lọc hiện tại.
              </div>
            ) : (
              <div className="admin-promo-picker-list">
                {groupedPickerProducts.map(({ sp, variants }) => {
                  const groupIds = variants.map((v) => v.ma_quy_cach);
                  const checkedInGroup = groupIds.filter((id) => selectedSet.has(id)).length;
                  const allGroupChecked = checkedInGroup === groupIds.length && groupIds.length > 0;
                  return (
                    <div key={sp.ma_san_pham} className="admin-promo-group-card">
                      <div className="admin-promo-group-head">
                        <img
                          src={getProductPrimaryImage(db, sp.ma_san_pham)}
                          alt={sp.ten_san_pham}
                          onError={handleImageError}
                          className="admin-promo-picker-thumb"
                        />
                        <div className="admin-promo-picker-info">
                          <strong className="admin-clamp-2">{sp.ten_san_pham}</strong>
                          <span className="admin-promo-picker-meta">
                            {sp.thuong_hieu ? `${sp.thuong_hieu} · ` : ''}
                            Đã chọn {checkedInGroup}/{variants.length} quy cách
                            {sp.hien_thi === 0 ? ' · SP đang ẩn' : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          className={`admin-promo-preset-btn ${allGroupChecked ? 'active' : ''}`}
                          onClick={() => toggleProductAllVariants(groupIds)}
                        >
                          {allGroupChecked ? 'Bỏ chọn SP' : 'Chọn hết SP'}
                        </button>
                      </div>

                      <div className="admin-promo-variant-list">
                        {variants.map((v) => {
                          const checked = selectedSet.has(v.ma_quy_cach);
                          const discPrice = Math.round(v.gia_ban * discountRate);
                          return (
                            <label
                              key={v.ma_quy_cach}
                              className={`admin-promo-variant-row ${checked ? 'is-selected' : ''}`}
                            >
                              <input
                                type="checkbox"
                                className="admin-check"
                                checked={checked}
                                onChange={() => toggleVariant(v.ma_quy_cach)}
                              />
                              <div className="admin-promo-variant-info">
                                <span className="admin-promo-variant-name">{v.ten_quy_cach}</span>
                                <span className="admin-promo-variant-sku">
                                  {v.sku} · Tồn: {v.so_luong_ton}
                                  {v.hien_thi === 0 ? ' · Ẩn' : ''}
                                </span>
                              </div>
                              <div className="admin-promo-picker-prices">
                                {checked ? (
                                  <>
                                    <strong className="admin-promo-price-new">{formatVND(discPrice)}</strong>
                                    <span className="admin-promo-price-old">{formatVND(v.gia_ban)}</span>
                                  </>
                                ) : (
                                  <span className="admin-promo-price-base">{formatVND(v.gia_ban)}</span>
                                )}
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Right Column: Live Summary & Price Simulation */}
        <div className="admin-sticky-col">
          <div className="card admin-promo-preview-card">
            <div className="admin-promo-preview-banner">
              <div>
                <span className={`admin-promo-status-badge is-${statusInfo.key}`}>
                  {statusInfo.label}
                </span>
                <div className="admin-promo-preview-title">
                  {ten.trim() || 'Tên chương trình khuyến mãi'}
                </div>
              </div>
              <div className="admin-promo-preview-pct">-{Number(phanTram) || 0}%</div>
            </div>

            <div className="admin-kv-list" style={{ padding: '14px 18px 18px' }}>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Bắt đầu</span>
                <span className="admin-kv-value">{formatDateTime(normalizedStartSql)}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Kết thúc</span>
                <span className="admin-kv-value">{formatDateTime(normalizedEndSql)}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Thời lượng</span>
                <span className="admin-kv-value">{durationLabel}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Tiến độ</span>
                <span className="admin-kv-value">{statusInfo.sublabel}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Quy cách áp dụng</span>
                <span className="admin-kv-value">
                  {selectedVariantIds.length} quy cách ({selectedProductCount} SP)
                </span>
              </div>
            </div>
          </div>

          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '0.96rem' }}>Mô phỏng giá sau giảm (-{Number(phanTram) || 0}%)</h3>
            <div className="admin-kv-list">
              {[100000, 300000, 500000, 1000000].map((sample) => {
                const after = Math.round(sample * discountRate);
                const saved = sample - after;
                return (
                  <div key={sample} className="admin-kv-row">
                    <span className="admin-kv-label">{formatVND(sample)}</span>
                    <span className="admin-kv-value" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                      <strong style={{ color: '#006837' }}>{formatVND(after)}</strong>
                      <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                        Tiết kiệm {formatVND(saved)}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {existing && (
            <div className="card admin-card-pad" style={{ gap: 10 }}>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Xóa chương trình sẽ đưa toàn bộ quy cách đang gắn về giá gốc.
              </div>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                style={{ width: '100%' }}
                onClick={() => setConfirmDeleteOpen(true)}
              >
                <Trash2 size={14} /> Xóa chương trình này
              </button>
            </div>
          )}
        </div>
      </div>

      {existing && (
        <ConfirmDialog
          open={confirmDeleteOpen}
          title="Xóa chương trình khuyến mãi?"
          description={
            <>
              Bạn có chắc chắn muốn xóa khuyến mãi <strong>{existing.ten_khuyen_mai}</strong> không?
            </>
          }
          confirmLabel="Xóa khuyến mãi"
          onConfirm={() => {
            deletePromotion(existing.ma_khuyen_mai);
            setConfirmDeleteOpen(false);
            navigate('/admin/khuyen-mai');
          }}
          onCancel={() => setConfirmDeleteOpen(false)}
        />
      )}
    </form>
  );
};

type BannerSortKey = 'order' | 'title' | 'status';

const BANNER_SORT_OPTIONS: SortColumnOption<BannerSortKey>[] = [
  { key: 'order', label: 'Thứ tự hiển thị', type: 'number' },
  { key: 'title', label: 'Tiêu đề', type: 'text' },
  { key: 'status', label: 'Trạng thái', type: 'text' },
];

export const AdminBannersPage: React.FC = () => {
  const { db, toggleBannerVisibility, showToast } = useStore();
  const navigate = useNavigate();
  const [sortKey, setSortKey] = useState<BannerSortKey>('order');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: React.ReactNode;
    confirmLabel: string;
    variant?: 'danger' | 'primary';
    onConfirm: () => void;
  } | null>(null);

  const sortedBanners = useMemo(() => {
    return db.banner.slice().sort((a, b) => {
      if (sortKey === 'title') {
        return compareValues(a.tieu_de || `Banner #${a.ma_banner}`, b.tieu_de || `Banner #${b.ma_banner}`, sortDir);
      }
      if (sortKey === 'status') {
        return compareValues(a.hien_thi === 1 ? 'Hiện' : 'Ẩn', b.hien_thi === 1 ? 'Hiện' : 'Ẩn', sortDir);
      }
      return compareValues(a.thu_tu, b.thu_tu, sortDir);
    });
  }, [db.banner, sortKey, sortDir]);

  const handleSortCol = (key: BannerSortKey) => {
    const next = toggleSortState(sortKey, sortDir, key);
    setSortKey(next.key);
    setSortDir(next.dir);
  };

  const allSelected =
    sortedBanners.length > 0 && sortedBanners.every((b) => selectedIds.includes(b.ma_banner));

  const toggleOne = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    setSelectedIds(allSelected ? [] : sortedBanners.map((b) => b.ma_banner));
  };

  const handleSingleVisibility = (id: number, title: string, currentlyVisible: boolean) => {
    if (currentlyVisible) {
      setConfirmState({
        title: 'Ẩn banner khỏi trang chủ?',
        description: (
          <>
            Banner <strong>{title}</strong> sẽ được ẩn (không xóa dữ liệu) và không hiển thị trên trang chủ.
          </>
        ),
        confirmLabel: 'Ẩn banner',
        variant: 'danger',
        onConfirm: () => {
          toggleBannerVisibility(id);
          setConfirmState(null);
        },
      });
    } else {
      toggleBannerVisibility(id);
    }
  };

  const handleBulkVisibility = (targetVisible: 0 | 1) => {
    const targets = sortedBanners.filter(
      (b) => selectedIds.includes(b.ma_banner) && b.hien_thi !== targetVisible
    );
    if (targets.length === 0) {
      showToast(
        targetVisible === 0
          ? 'Các banner đã chọn đều đang ẩn.'
          : 'Các banner đã chọn đều đang hiển thị.'
      );
      return;
    }
    setConfirmState({
      title: targetVisible === 0 ? 'Ẩn nhiều banner?' : 'Hiển thị nhiều banner?',
      description: (
        <>
          Bạn có chắc muốn <strong>{targetVisible === 0 ? 'ẩn' : 'hiển thị lại'}</strong>{' '}
          <strong>{targets.length} banner</strong> đã chọn không?
        </>
      ),
      confirmLabel: targetVisible === 0 ? `Ẩn ${targets.length} banner` : `Hiện ${targets.length} banner`,
      variant: targetVisible === 0 ? 'danger' : 'primary',
      onConfirm: () => {
        targets.forEach((b) => toggleBannerVisibility(b.ma_banner));
        setSelectedIds([]);
        setConfirmState(null);
      },
    });
  };

  const activeBannersCount = sortedBanners.filter((b) => b.hien_thi === 1).length;

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Quản lý Banner</h1>
          <p className="admin-page-subtitle">
            {sortedBanners.length} banner ·{' '}
            <strong className="text-brand-700">{activeBannersCount}</strong> đang hiển thị trên trang chủ — nhấn vào banner để chỉnh sửa
          </p>
        </div>
        <div className="admin-page-actions">
          <AdminSortControl
            options={BANNER_SORT_OPTIONS}
            sortKey={sortKey}
            sortDir={sortDir}
            onChangeKey={setSortKey}
            onChangeDir={setSortDir}
          />
          <Link to="/admin/banner/them" className="btn btn-primary btn-sm">
            <Plus size={15} /> Thêm banner
          </Link>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="admin-bulk-bar">
          <strong>Đã chọn {selectedIds.length} banner</strong>
          <div className="admin-bulk-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => handleBulkVisibility(1)}>
              <Eye size={14} /> Hiện đã chọn
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => handleBulkVisibility(0)}>
              <EyeOff size={14} /> Ẩn đã chọn
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedIds([])}>
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      <div className="card table-wrap admin-desktop-table">
        <table className="data-table admin-table">
          <thead>
            <tr>
              <th style={{ width: 40, textAlign: 'center' }}>
                <input
                  type="checkbox"
                  className="admin-check"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="Chọn tất cả banner"
                />
              </th>
              <th style={{ width: 164 }}>Ảnh banner (3:1)</th>
              <SortableTh
                label="Tiêu đề & Liên kết"
                sortKey="title"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
              />
              <SortableTh
                label="Thứ tự"
                sortKey="order"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                align="center"
                style={{ width: 96 }}
              />
              <SortableTh
                label="Hiển thị"
                sortKey="status"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                align="right"
                style={{ width: 142 }}
              />
            </tr>
          </thead>
          <tbody>
            {sortedBanners.map((b) => (
              <tr
                key={b.ma_banner}
                className="admin-clickable-row"
                onClick={() => navigate(`/admin/banner/${b.ma_banner}`)}
                style={{ opacity: b.hien_thi === 1 ? 1 : 0.65 }}
              >
                <td style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    className="admin-check"
                    checked={selectedIds.includes(b.ma_banner)}
                    onChange={() => toggleOne(b.ma_banner)}
                    aria-label={`Chọn banner ${b.tieu_de || b.ma_banner}`}
                  />
                </td>
                <td>
                  <div className="w-36 overflow-hidden rounded-md border border-stone-200 bg-brand-900" style={{ aspectRatio: '3 / 1' }}>
                    <img
                      src={resolveAssetUrl(b.duong_dan_anh)}
                      alt={b.tieu_de || `Banner #${b.ma_banner}`}
                      className="h-full w-full object-cover"
                    />
                  </div>
                </td>
                <td>
                  <strong className="line-clamp-1 block text-sm font-bold text-stone-900">
                    {b.tieu_de || `Banner #${b.ma_banner}`}
                  </strong>
                  <div className="mt-0.5 truncate text-xs text-stone-500">
                    {b.duong_dan_lien_ket ? (
                      <code className="font-mono text-[11px]">{b.duong_dan_lien_ket}</code>
                    ) : (
                      'Không có liên kết'
                    )}
                  </div>
                </td>
                <td style={{ textAlign: 'center' }}>
                  <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-stone-100 px-1.5 text-xs font-bold text-stone-700">
                    #{b.thu_tu}
                  </span>
                </td>
                <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                  <div className="inline-flex items-center justify-end gap-2">
                    <AdminStatusBadge
                      label={b.hien_thi === 1 ? 'Hiện' : 'Ẩn'}
                      tone={b.hien_thi === 1 ? 'success' : 'neutral'}
                    />
                    <button
                      type="button"
                      className={`admin-icon-btn ${b.hien_thi === 1 ? 'is-danger' : 'is-primary'}`}
                      title={b.hien_thi === 1 ? 'Ẩn banner' : 'Hiển thị banner'}
                      aria-label={b.hien_thi === 1 ? 'Ẩn banner' : 'Hiển thị banner'}
                      onClick={() =>
                        handleSingleVisibility(
                          b.ma_banner,
                          b.tieu_de || `Banner #${b.ma_banner}`,
                          b.hien_thi === 1
                        )
                      }
                    >
                      {b.hien_thi === 1 ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards for Banners */}
      <div className="admin-mobile-cards">
        <div className="admin-mobile-select-bar">
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input type="checkbox" className="admin-check" checked={allSelected} onChange={toggleAll} />
            <span>Chọn tất cả ({sortedBanners.length})</span>
          </label>
          {selectedIds.length > 0 && (
            <span style={{ color: 'var(--brand-primary)' }}>Đã chọn: {selectedIds.length}</span>
          )}
        </div>

        {sortedBanners.map((b) => {
          const isSelected = selectedIds.includes(b.ma_banner);
          return (
            <div
              key={b.ma_banner}
              className="card admin-clickable-row"
              onClick={() => navigate(`/admin/banner/${b.ma_banner}`)}
              style={{
                padding: 12,
                display: 'grid',
                gap: 10,
                opacity: b.hien_thi === 1 ? 1 : 0.72,
                borderColor: isSelected ? 'var(--brand-primary)' : undefined,
              }}
            >
              <div style={{ width: '100%', aspectRatio: '3 / 1', borderRadius: 8, overflow: 'hidden', background: '#006738' }}>
                <img
                  src={resolveAssetUrl(b.duong_dan_anh)}
                  alt={b.tieu_de || `Banner #${b.ma_banner}`}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <input
                  type="checkbox"
                  className="admin-check"
                  style={{ marginTop: 3 }}
                  checked={isSelected}
                  onClick={(e) => e.stopPropagation()}
                  onChange={() => toggleOne(b.ma_banner)}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong className="admin-clamp-2" style={{ fontSize: '0.88rem' }}>
                    {b.tieu_de || `Banner #${b.ma_banner}`}
                  </strong>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    Thứ tự: {b.thu_tu} · {b.duong_dan_lien_ket || 'Không liên kết'}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <AdminStatusBadge
                  label={b.hien_thi === 1 ? 'Đang hiện' : 'Đang ẩn'}
                  tone={b.hien_thi === 1 ? 'success' : 'neutral'}
                />
                <button
                  type="button"
                  className={`btn btn-sm ${b.hien_thi === 1 ? 'btn-danger' : 'btn-primary'}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSingleVisibility(
                      b.ma_banner,
                      b.tieu_de || `Banner #${b.ma_banner}`,
                      b.hien_thi === 1
                    );
                  }}
                >
                  {b.hien_thi === 1 ? (
                    <>
                      <EyeOff size={13} /> Ẩn banner
                    </>
                  ) : (
                    <>
                      <Eye size={13} /> Hiện banner
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        variant={confirmState?.variant}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
};

export const AdminBannerFormPage: React.FC = () => {
  const { bannerId } = useParams<{ bannerId?: string }>();
  const { db, saveBanner, showToast } = useStore();
  const navigate = useNavigate();

  const existing = bannerId
    ? db.banner.find((b) => b.ma_banner === Number(bannerId))
    : undefined;

  const [tieuDe, setTieuDe] = useState(existing?.tieu_de ?? '');
  const [duongDanAnh, setDuongDanAnh] = useState(
    existing?.duong_dan_anh ?? '/images/banner/yen-sao.webp'
  );
  const [duongDanLienKet, setDuongDanLienKet] = useState(existing?.duong_dan_lien_ket ?? '/?khuyen_mai=1');
  const [thuTu, setThuTu] = useState(existing?.thu_tu ?? db.banner.length + 1);
  const [hienThi, setHienThi] = useState<0 | 1>(existing ? existing.hien_thi : 1);
  const [isDraggingBanner, setIsDraggingBanner] = useState(false);
  const [bannerPreviewOpen, setBannerPreviewOpen] = useState(false);

  const applyBannerFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      showToast('Vui lòng chọn tệp hình ảnh hợp lệ');
      return;
    }
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 1600);
      setDuongDanAnh(dataUrl);
      if (!tieuDe.trim()) {
        setTieuDe(file.name.replace(/\.[^.]+$/, ''));
      }
      showToast('Đã nạp ảnh banner từ thiết bị');
    } catch {
      showToast('Không thể đọc tệp ảnh banner');
    }
  };

  const handleUploadBannerFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await applyBannerFile(file);
    e.target.value = '';
  };

  const isLocalBannerImage = duongDanAnh.startsWith('data:image/');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await saveBanner({
      ma_banner: existing?.ma_banner,
      tieu_de: tieuDe,
      duong_dan_anh: duongDanAnh,
      duong_dan_lien_ket: duongDanLienKet,
      thu_tu: Number(thuTu),
      hien_thi: hienThi,
    });
    if (!res.ok && res.error) {
      showToast(res.error);
      return;
    }
    navigate('/admin/banner');
  };

  const activeBannersCount = db.banner.filter((b) => b.hien_thi === 1).length;

  return (
    <form onSubmit={handleSubmit} className="admin-page">
      <div className="admin-page-head">
        <div className="admin-page-head-left">
          <Link to="/admin/banner" className="btn btn-outline btn-sm">
            ← Quay lại
          </Link>
          <div>
            <h1>{existing ? `Chi tiết banner #${existing.ma_banner}` : 'Thêm banner mới'}</h1>
            <p className="admin-page-subtitle">
              Thứ tự hiển thị #{thuTu} • {hienThi === 1 ? 'Đang hiển thị trên trang chủ' : 'Đang ẩn'}
            </p>
          </div>
        </div>
        <div className="admin-page-actions">
          <button type="submit" className="btn btn-primary btn-sm">
            {existing ? 'Lưu thay đổi' : 'Thêm banner'}
          </button>
        </div>
      </div>

      <div className="admin-detail-grid">
        <div className="admin-detail-main">
          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Thông tin &amp; Ảnh banner</h3>
            <div className="form-grid-2">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Tiêu đề banner (dùng làm alt ảnh)</label>
                <input
                  className="form-input"
                  placeholder="Nhập tiêu đề banner"
                  value={tieuDe}
                  onChange={(e) => setTieuDe(e.target.value)}
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Đường dẫn liên kết</label>
                <input
                  className="form-input"
                  placeholder="VD: /?khuyen_mai=1"
                  value={duongDanLienKet}
                  onChange={(e) => setDuongDanLienKet(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0, display: 'grid', gap: 10 }}>
              <label className="form-label" style={{ marginBottom: 0 }}>
                Ảnh banner (tải từ thiết bị hoặc nhập URL) *
              </label>

              <label
                className={`admin-dropzone${isDraggingBanner ? ' is-dragging' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingBanner(true);
                }}
                onDragLeave={() => setIsDraggingBanner(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingBanner(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void applyBannerFile(file);
                }}
              >
                <span className="admin-dropzone-icon">
                  <Upload size={19} />
                </span>
                <span className="admin-dropzone-title">
                  Kéo thả ảnh banner vào đây hoặc bấm để chọn từ thiết bị
                </span>
                <span className="admin-dropzone-hint">
                  Khuyến nghị tỷ lệ 3:1 (VD: 1500×500px) • Hỗ trợ JPG, PNG, WebP
                </span>
                <input type="file" accept="image/*" hidden onChange={handleUploadBannerFile} />
              </label>

              <div className="admin-url-divider">hoặc nhập đường dẫn URL ảnh</div>

              {isLocalBannerImage ? (
                <div className="admin-upload-chip">
                  <span>Đã tải ảnh banner từ thiết bị (xem trước bên dưới)</span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setDuongDanAnh('')}
                  >
                    <X size={13} /> Đổi sang URL
                  </button>
                </div>
              ) : (
                <div className="admin-url-group">
                  <div className="admin-url-input-wrap">
                    <span className="admin-url-input-icon">
                      <Link2 size={15} />
                    </span>
                    <input
                      className="form-input"
                      required
                      placeholder="/images/banner/... hoặc https://..."
                      value={duongDanAnh}
                      onChange={(e) => setDuongDanAnh(e.target.value)}
                    />
                  </div>
                  {duongDanAnh.trim() && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      title="Xóa đường dẫn ảnh"
                      onClick={() => setDuongDanAnh('')}
                    >
                      <X size={14} /> Xóa
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="form-grid-2">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Thứ tự hiển thị</label>
                <input
                  type="number"
                  min={0}
                  className="form-input"
                  value={thuTu}
                  onChange={(e) => setThuTu(Number(e.target.value))}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    className="admin-check"
                    checked={hienThi === 1}
                    onChange={(e) => setHienThi(e.target.checked ? 1 : 0)}
                  />
                  <span>Hiển thị trên trang chủ</span>
                </label>
              </div>
            </div>
          </div>

          <div className="card admin-card-pad">
            <div className="flex items-center justify-between gap-2">
              <h3 style={{ margin: 0, fontSize: '1rem' }}>Xem trước banner (3:1)</h3>
              <span className="text-xs text-stone-500">Bấm vào ảnh để phóng to</span>
            </div>
            {duongDanAnh.trim() ? (
              <button
                type="button"
                className="dt-zoomable-box"
                onClick={() => setBannerPreviewOpen(true)}
                aria-label="Phóng to ảnh banner"
                style={{
                  width: '100%',
                  aspectRatio: '3 / 1',
                  borderRadius: 10,
                  overflow: 'hidden',
                  background: '#006738',
                  border: '1px solid var(--border)',
                }}
              >
                <img
                  src={resolveAssetUrl(duongDanAnh)}
                  alt={tieuDe || 'Xem trước banner'}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
                <span className="pd-zoom-badge" aria-hidden="true">
                  <ZoomIn size={15} />
                </span>
              </button>
            ) : (
              <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                Nhập đường dẫn hoặc tải ảnh từ thiết bị để xem trước.
              </div>
            )}
          </div>
        </div>

        <div className="admin-sticky-col">
          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Trạng thái &amp; Cấu hình</h3>
            <div className="admin-kv-list">
              <div className="admin-kv-row">
                <span className="admin-kv-label">Trạng thái</span>
                <span className="admin-kv-value">
                  <AdminStatusBadge
                    label={hienThi === 1 ? 'Đang hiển thị' : 'Đang ẩn'}
                    tone={hienThi === 1 ? 'success' : 'neutral'}
                  />
                </span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Thứ tự hiển thị</span>
                <span className="admin-kv-value">#{thuTu}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Liên kết đích</span>
                <span className="admin-kv-value">
                  <code>{duongDanLienKet || '/'}</code>
                </span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Banner đang bật</span>
                <span className="admin-kv-value">
                  {activeBannersCount} / {db.banner.length}
                </span>
              </div>
            </div>
            <Link to="/" className="btn btn-outline btn-sm" style={{ width: '100%' }}>
              Mở trang chủ kiểm tra
            </Link>
          </div>
        </div>
      </div>

      <ImageLightbox
        open={bannerPreviewOpen && Boolean(duongDanAnh.trim())}
        images={[{ src: resolveAssetUrl(duongDanAnh), alt: tieuDe || 'Xem trước banner' }]}
        title={tieuDe || 'Xem trước banner'}
        onClose={() => setBannerPreviewOpen(false)}
      />
    </form>
  );
};
