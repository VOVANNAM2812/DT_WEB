import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  Boxes,
  Check,
  Download,
  Minus,
  Package,
  PackagePlus,
  Plus,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import {
  AdminAlert,
  AdminSortControl,
  AdminStatCard,
  compareValues,
  SortableTh,
  toggleSortState,
  type SortColumnOption,
  type SortDirection,
} from '../../components/admin/AdminUI';
import {
  formatVND,
  getVariantPrimaryImage,
  handleImageError,
  productBelongsToCategory,
} from '../../utils/format';

export type WarehouseMode = 'overview' | 'adjust' | 'import';

interface DraftImportLine {
  ma_quy_cach: number;
  so_luong_nhap: number;
  don_gia_nhap?: number;
}

interface WarehouseLocationState {
  preselectVariantId?: number;
}

type InventorySortKey = 'sku' | 'name' | 'variant' | 'price' | 'stock';

const INVENTORY_SORT_OPTIONS: SortColumnOption<InventorySortKey>[] = [
  { key: 'name', label: 'Tên sản phẩm', type: 'text' },
  { key: 'sku', label: 'Mã SKU', type: 'text' },
  { key: 'variant', label: 'Quy cách', type: 'text' },
  { key: 'price', label: 'Giá bán', type: 'number' },
  { key: 'stock', label: 'Số lượng tồn', type: 'number' },
];

const MODE_META: Record<WarehouseMode, { title: string; subtitle: string }> = {
  overview: {
    title: 'Quản lý kho',
    subtitle: 'Xem danh sách sản phẩm trong kho, giá bán và số lượng tồn kho hiện tại theo từng quy cách',
  },
  adjust: {
    title: 'Điều chỉnh tồn kho',
    subtitle: 'Cập nhật trực tiếp số lượng tồn kho cho từng quy cách sản phẩm sau khi kiểm kê',
  },
  import: {
    title: 'Nhập kho hàng hóa',
    subtitle: 'Chọn quy cách sản phẩm hoặc tải file Excel để cộng thêm số lượng vào tồn kho hiện tại',
  },
};

function parsePositiveIntInput(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, '').replace(/^0+/, '');
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 0;
}

function parseNonNegativeIntInput(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 0;
}

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value >= 1;
}

function parseExcelPositiveInt(cell: string | number | null | undefined): number {
  if (typeof cell === 'number') {
    return Number.isSafeInteger(cell) && cell >= 1 ? cell : 0;
  }
  const trimmed = String(cell ?? '')
    .trim()
    .replace(/\s*(đ|₫|vnđ|vnd)$/i, '')
    .trim();
  if (!trimmed) return 0;
  if (!/^\d+$/.test(trimmed) && !/^\d{1,3}([.,\s]\d{3})+$/.test(trimmed)) {
    return 0;
  }
  const parsed = Number.parseInt(trimmed.replace(/[.,\s]/g, ''), 10);
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : 0;
}

function normalizeHeaderKey(key: string): string {
  return key
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

const CODE_HEADER_KEYS = new Set([
  'ma_quy_cach',
  'ma_qc',
  'quy_cach',
  'sku',
  'ma_sku',
  'id',
]);

const QTY_HEADER_KEYS = new Set([
  'so_luong_nhap',
  'so_luong',
  'sl_nhap',
  'sl',
  'qty',
  'quantity',
]);

const PRICE_HEADER_KEYS = new Set([
  'don_gia_nhap',
  'gia_nhap',
  'don_gia',
  'gia',
  'price',
  'unit_price',
  'import_price',
]);

export const AdminStockImportPage: React.FC<{ mode?: WarehouseMode }> = ({ mode = 'overview' }) => {
  const { db, importVariantStock, updateVariantStock, showToast } = useStore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [sortKey, setSortKey] = useState<InventorySortKey>('name');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');

  // Draft stock edits per ma_quy_cach (used on /admin/quan-ly-kho/dieu-chinh)
  const [stockDrafts, setStockDrafts] = useState<Record<number, number>>({});

  // Import state (used on /admin/quan-ly-kho/nhap-kho)
  const [lines, setLines] = useState<DraftImportLine[]>([]);
  const [supplier, setSupplier] = useState('');
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');
  const [excelNotice, setExcelNotice] = useState<{
    addedCount: number;
    skippedWarnings: string[];
  } | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);

  // Sync ?q= query param when navigating to /admin/quan-ly-kho/dieu-chinh?q=<sku>
  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null) {
      setSearch(qParam);
    }
  }, [searchParams]);

  // Preselect variant if navigated from overview with state.preselectVariantId
  useEffect(() => {
    if (mode !== 'import') return;
    const state = location.state as WarehouseLocationState | null;
    const variantId = state?.preselectVariantId;
    if (!variantId) return;
    setLines((prev) => {
      if (prev.some((l) => l.ma_quy_cach === variantId)) return prev;
      return [...prev, { ma_quy_cach: variantId, so_luong_nhap: 1 }];
    });
  }, [mode, location.state]);

  const variantCatalog = useMemo(() => {
    const productMap = new Map(db.san_pham.map((p) => [p.ma_san_pham, p]));
    return db.quy_cach
      .map((qc) => {
        const sp = productMap.get(qc.ma_san_pham);
        if (!sp) return null;
        return { qc, sp };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [db.quy_cach, db.san_pham]);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = variantCatalog.filter(({ qc, sp }) => {
      if (catFilter !== 'ALL' && !productBelongsToCategory(db, sp, Number(catFilter))) return false;
      if (
        q &&
        !`${qc.ma_quy_cach} ${qc.sku} ${sp.ten_san_pham} ${qc.ten_quy_cach} ${sp.thuong_hieu ?? ''}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });

    return list.slice().sort((a, b) => {
      if (sortKey === 'sku') return compareValues(a.qc.sku, b.qc.sku, sortDir);
      if (sortKey === 'variant') return compareValues(a.qc.ten_quy_cach, b.qc.ten_quy_cach, sortDir);
      if (sortKey === 'price') return compareValues(a.qc.gia_ban, b.qc.gia_ban, sortDir);
      if (sortKey === 'stock') return compareValues(a.qc.so_luong_ton, b.qc.so_luong_ton, sortDir);
      return compareValues(a.sp.ten_san_pham, b.sp.ten_san_pham, sortDir);
    });
  }, [db, variantCatalog, search, catFilter, sortKey, sortDir]);

  const handleSortCol = (key: InventorySortKey) => {
    const next = toggleSortState(sortKey, sortDir, key);
    setSortKey(next.key);
    setSortDir(next.dir);
  };

  const totalCurrentStock = useMemo(
    () => db.quy_cach.reduce((sum, q) => sum + q.so_luong_ton, 0),
    [db.quy_cach]
  );

  const dirtyDraftEntries = useMemo(() => {
    const variantById = new Map(db.quy_cach.map((q) => [q.ma_quy_cach, q]));
    return Object.entries(stockDrafts)
      .map(([idStr, nextVal]) => {
        const id = Number(idStr);
        const qc = variantById.get(id);
        if (!qc || qc.so_luong_ton === nextVal) return null;
        return { ma_quy_cach: id, actual: qc.so_luong_ton, nextVal };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [db.quy_cach, stockDrafts]);

  const selectedIds = useMemo(() => new Set(lines.map((l) => l.ma_quy_cach)), [lines]);

  const resolvedLines = useMemo(
    () =>
      lines
        .map((line) => {
          const qc = db.quy_cach.find((q) => q.ma_quy_cach === line.ma_quy_cach);
          if (!qc) return null;
          const sp = db.san_pham.find((p) => p.ma_san_pham === qc.ma_san_pham);
          if (!sp) return null;
          return { line, qc, sp };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
    [db.quy_cach, db.san_pham, lines]
  );

  const totalImportQty = resolvedLines.reduce((s, r) => s + (r.line.so_luong_nhap || 0), 0);
  const totalImportCost = resolvedLines.reduce(
    (sum, { line }) => sum + (line.don_gia_nhap ?? 0) * line.so_luong_nhap, 0
  );

  // Stock inline editing helpers
  const getDraftStock = (maQuyCach: number, actual: number) =>
    stockDrafts[maQuyCach] !== undefined ? stockDrafts[maQuyCach] : actual;

  const setDraftStock = (maQuyCach: number, nextVal: number) => {
    setStockDrafts((prev) => ({ ...prev, [maQuyCach]: Math.max(0, Math.round(nextVal)) }));
  };

  const handleSaveStock = async (maQuyCach: number, actual: number) => {
    const nextVal = getDraftStock(maQuyCach, actual);
    if (nextVal === actual) return;
    if (!(await updateVariantStock(maQuyCach, nextVal)).ok) return;
    setStockDrafts((prev) => {
      const next = { ...prev };
      delete next[maQuyCach];
      return next;
    });
  };

  const handleSaveAllStocks = async () => {
    if (dirtyDraftEntries.length === 0) return;
    const failed: Record<number, number> = {};
    for (const { ma_quy_cach, nextVal } of dirtyDraftEntries) {
      if (!(await updateVariantStock(ma_quy_cach, nextVal)).ok) failed[ma_quy_cach] = nextVal;
    }
    setStockDrafts(failed);
    if (!Object.keys(failed).length) showToast('Đã lưu các điều chỉnh tồn kho.');
  };

  const handleResetDraft = (maQuyCach: number) => {
    setStockDrafts((prev) => {
      const next = { ...prev };
      delete next[maQuyCach];
      return next;
    });
  };

  // Import lines helpers
  const toggleLine = (maQuyCach: number) => {
    setError('');
    setLines((prev) => {
      if (prev.some((l) => l.ma_quy_cach === maQuyCach)) {
        return prev.filter((l) => l.ma_quy_cach !== maQuyCach);
      }
      return [...prev, { ma_quy_cach: maQuyCach, so_luong_nhap: 1 }];
    });
  };

  const updateLine = (maQuyCach: number, so_luong_nhap: number) => {
    setLines((prev) =>
      prev.map((l) => (l.ma_quy_cach === maQuyCach ? { ...l, so_luong_nhap } : l))
    );
  };

  const stepLine = (maQuyCach: number, delta: number) => {
    setLines((prev) =>
      prev.map((l) =>
        l.ma_quy_cach === maQuyCach
          ? { ...l, so_luong_nhap: Math.max(1, (l.so_luong_nhap || 0) + delta) }
          : l
      )
    );
  };

  const removeLine = (maQuyCach: number) => {
    setLines((prev) => prev.filter((l) => l.ma_quy_cach !== maQuyCach));
  };

  const handleDownloadSampleExcel = () => {
    const sampleRows = db.quy_cach.slice(0, 8).map((qc, idx) => ({
      ma_quy_cach: qc.ma_quy_cach,
      so_luong_nhap: (idx + 1) * 5,
      don_gia_nhap: Math.max(1000, Math.round((qc.gia_ban * 0.7) / 1000) * 1000),
    }));
    const ws = XLSX.utils.json_to_sheet(sampleRows, {
      header: ['ma_quy_cach', 'so_luong_nhap', 'don_gia_nhap'],
    });
    ws['!cols'] = [{ wch: 16 }, { wch: 16 }, { wch: 18 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'NhapKho');
    XLSX.writeFile(wb, 'mau-nhap-kho.xlsx');
    showToast('Đã tải file Excel mẫu (mau-nhap-kho.xlsx)');
  };

  const handleImportExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setExcelNotice(null);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        setError('File Excel không có dữ liệu.');
        return;
      }

      const sheet = workbook.Sheets[firstSheetName];
      const matrix = XLSX.utils.sheet_to_json<(string | number | null | undefined)[]>(sheet, {
        header: 1,
        defval: '',
        blankrows: false,
      });

      if (matrix.length === 0) {
        setError('File Excel không có dòng dữ liệu nào.');
        return;
      }

      const firstRow = matrix[0].map((cell) => normalizeHeaderKey(String(cell ?? '')));
      let codeCol = firstRow.findIndex((k) => CODE_HEADER_KEYS.has(k));
      let qtyCol = firstRow.findIndex((k) => QTY_HEADER_KEYS.has(k));
      let priceCol = firstRow.findIndex((k) => PRICE_HEADER_KEYS.has(k));
      const hasRecognizedHeader = codeCol !== -1 || qtyCol !== -1 || priceCol !== -1;
      let startRow = 1;

      if (hasRecognizedHeader) {
        if (codeCol === -1) {
          setError('File Excel thiếu cột mã quy cách (ma_quy_cach hoặc SKU) nên không thể xác định sản phẩm.');
          return;
        }
      } else {
        const firstRowHasHeader =
          firstRow.some((k) => /[a-z]/.test(k)) &&
          !db.quy_cach.some(
            (qc) => qc.sku.toLowerCase() === String(matrix[0][0] ?? '').trim().toLowerCase()
          );
        codeCol = 0;
        qtyCol = firstRow.length >= 2 ? 1 : -1;
        priceCol = firstRow.length >= 3 ? 2 : -1;
        startRow = firstRowHasHeader ? 1 : 0;
      }

      const variantById = new Map(db.quy_cach.map((q) => [q.ma_quy_cach, q]));
      const variantBySku = new Map(db.quy_cach.map((q) => [q.sku.trim().toLowerCase(), q]));

      const importedMap = new Map<number, { qty: number; price?: number }>();
      const skippedWarnings: string[] = [];

      for (let i = startRow; i < matrix.length; i++) {
        const row = matrix[i];
        const rawCode = String(row?.[codeCol] ?? '').trim();
        const rawQty = qtyCol !== -1 ? String(row?.[qtyCol] ?? '').trim() : '';
        const rawPrice = priceCol !== -1 ? String(row?.[priceCol] ?? '').trim() : '';
        if (!rawCode && !rawQty && !rawPrice) continue;

        const rowNum = i + 1;
        const parsedId = Number(rawCode);
        const matchedVariant =
          (Number.isInteger(parsedId) && parsedId > 0 ? variantById.get(parsedId) : undefined) ??
          variantBySku.get(rawCode.toLowerCase());

        if (!matchedVariant) {
          skippedWarnings.push(`Dòng ${rowNum}: không tìm thấy mã quy cách "${rawCode}".`);
          continue;
        }

        let qty = 0;
        if (rawQty !== '') {
          const parsedQty = parseExcelPositiveInt(row?.[qtyCol]);
          if (!isPositiveInteger(parsedQty) || parsedQty > 100000) {
            skippedWarnings.push(
              `Dòng ${rowNum}: số lượng nhập "${rawQty}" không hợp lệ (phải là số nguyên từ 1 đến 100.000).`
            );
            continue;
          }
          qty = parsedQty;
        }

        let price: number | undefined;
        if (rawPrice !== '') {
          const parsedPrice = parseExcelPositiveInt(row?.[priceCol]);
          if (!isPositiveInteger(parsedPrice) || parsedPrice > 1000000000) {
            skippedWarnings.push(
              `Dòng ${rowNum}: đơn giá nhập "${rawPrice}" không hợp lệ (phải là số nguyên từ 1 đến 1.000.000.000).`
            );
            continue;
          }
          price = parsedPrice;
        }

        const existing = importedMap.get(matchedVariant.ma_quy_cach);
        importedMap.set(matchedVariant.ma_quy_cach, {
          qty: (existing?.qty ?? 0) + qty,
          price: price ?? existing?.price,
        });
      }

      if (importedMap.size === 0) {
        setError(
          skippedWarnings.length > 0
            ? `Không có dòng hợp lệ nào trong file Excel. ${skippedWarnings.slice(0, 3).join(' ')}`
            : 'File Excel không chứa dữ liệu hợp lệ (cần các cột: ma_quy_cach, so_luong_nhap và don_gia_nhap).'
        );
        return;
      }

      setLines((prev) => {
        const merged = new Map(prev.map((l) => [l.ma_quy_cach, l]));
        importedMap.forEach(({ qty, price }, id) => {
          const current = merged.get(id);
          merged.set(id, {
            ...current,
            ma_quy_cach: id,
            so_luong_nhap: (current?.so_luong_nhap ?? 0) + qty,
            don_gia_nhap: price ?? current?.don_gia_nhap,
          });
        });
        return Array.from(merged.values());
      });

      setExcelNotice({
        addedCount: importedMap.size,
        skippedWarnings,
      });
      showToast(`Đã nạp ${importedMap.size} quy cách từ file Excel`);
    } catch {
      setError('Không thể đọc file Excel. Vui lòng kiểm tra định dạng .xlsx, .xls hoặc .csv.');
    }
  };

  const handleRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (resolvedLines.length === 0) {
      setError('Vui lòng chọn ít nhất 1 sản phẩm / quy cách để nhập kho.');
      return;
    }
    if (!supplier.trim()) {
      setError('Vui lòng nhập tên nhà cung cấp.');
      return;
    }
    if (resolvedLines.some(({ line }) => !isPositiveInteger(line.so_luong_nhap) || line.so_luong_nhap > 100000)) {
      setError('Số lượng mỗi quy cách phải là số nguyên từ 1 đến 100.000.');
      return;
    }
    if (resolvedLines.some(({ line }) => !isPositiveInteger(line.don_gia_nhap ?? 0) || (line.don_gia_nhap ?? 0) > 1000000000)) {
      setError('Vui lòng nhập đơn giá từ 1 đến 1.000.000.000 đồng cho từng quy cách.');
      return;
    }
    setConfirmSubmit(true);
  };

  const handleConfirmImport = async () => {
    if (importing) return;
    setImporting(true);
    const res = await importVariantStock({
      nha_cung_cap: supplier.trim(),
      items: resolvedLines.map((r) => ({
        ma_quy_cach: r.line.ma_quy_cach,
        so_luong_nhap: r.line.so_luong_nhap,
        don_gia_nhap: r.line.don_gia_nhap ?? 0,
      })),
    });
    setImporting(false);
    setConfirmSubmit(false);
    if (!res.ok) {
      setError(res.error ?? 'Không thể cập nhật tồn kho');
      return;
    }
    setLines([]);
    setSupplier('');
    setExcelNotice(null);
  };

  const meta = MODE_META[mode];

  return (
    <div className="admin-page">
      {/* Page Header */}
      <div className="admin-page-head">
        <div>
          <h1>{meta.title}</h1>
          <p className="admin-page-subtitle">{meta.subtitle}</p>
        </div>
        <div className="admin-page-actions">
          {mode === 'import' && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                hidden
                onChange={handleImportExcelFile}
              />
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleDownloadSampleExcel}
              >
                <Download size={14} /> File mẫu Excel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} /> Nhập file Excel
              </button>
            </>
          )}
          {mode === 'adjust' && dirtyDraftEntries.length > 0 && (
            <>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setStockDrafts({})}
              >
                <RotateCcw size={14} /> Hoàn tác tất cả
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleSaveAllStocks}
              >
                <Save size={14} /> Lưu tất cả ({dirtyDraftEntries.length})
              </button>
            </>
          )}
          {mode === 'overview' && (
            <>
              <Link to="/admin/quan-ly-kho/dieu-chinh" className="btn btn-outline btn-sm">
                <SlidersHorizontal size={14} /> Điều chỉnh tồn kho
              </Link>
              <Link to="/admin/quan-ly-kho/nhap-kho" className="btn btn-primary btn-sm">
                <PackagePlus size={14} /> Nhập kho
              </Link>
            </>
          )}
          <Link to="/admin/quan-ly-san-pham" className="btn btn-outline btn-sm">
            Sản phẩm
          </Link>
        </div>
      </div>

      {/* 3 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <AdminStatCard
          label="Tổng sản phẩm"
          value={db.san_pham.length}
          icon={<Package size={16} aria-hidden="true" />}
        />
        <AdminStatCard
          label="Tổng quy cách (SKU)"
          value={db.quy_cach.length}
          icon={<Boxes size={16} aria-hidden="true" />}
        />
        <AdminStatCard
          label="Tổng tồn kho hiện tại"
          value={totalCurrentStock.toLocaleString('vi-VN')}
          tone="brand"
          icon={<PackagePlus size={16} aria-hidden="true" />}
        />
      </div>

      {/* 3-Page Sub-Navigation (Dropdown on mobile, Flush Segmented Bar on sm+) */}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <select
          aria-label="Chọn chức năng Quản lý kho"
          value={mode}
          onChange={(e) => {
            const next = e.target.value as WarehouseMode;
            if (next === 'overview') navigate('/admin/quan-ly-kho');
            else if (next === 'adjust') navigate('/admin/quan-ly-kho/dieu-chinh');
            else navigate('/admin/quan-ly-kho/nhap-kho');
          }}
          className="h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-xs font-semibold text-stone-800 transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 sm:hidden"
        >
          <option value="overview">Tồn kho ({variantCatalog.length})</option>
          <option value="adjust">
            Điều chỉnh tồn kho{dirtyDraftEntries.length > 0 ? ` (${dirtyDraftEntries.length})` : ''}
          </option>
          <option value="import">
            Nhập kho{resolvedLines.length > 0 ? ` (${resolvedLines.length})` : ''}
          </option>
        </select>

        <nav
          className="hidden sm:inline-flex h-10 flex-wrap items-center overflow-hidden rounded-lg border border-stone-200 bg-stone-100/75 p-0 text-xs font-semibold"
          aria-label="Điều hướng Quản lý kho"
        >
          <NavLink
            to="/admin/quan-ly-kho"
            end
            className={({ isActive }) =>
              `inline-flex h-full shrink-0 items-center justify-center gap-1.5 px-4 text-xs font-semibold leading-none whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-brand-600 text-white'
                  : 'text-stone-600 hover:bg-white/80 hover:text-stone-900'
              }`
            }
          >
            <Boxes size={14} className="shrink-0" aria-hidden="true" />
            <span>Tồn kho ({variantCatalog.length})</span>
          </NavLink>
          <NavLink
            to="/admin/quan-ly-kho/dieu-chinh"
            className={({ isActive }) =>
              `inline-flex h-full shrink-0 items-center justify-center gap-1.5 px-4 text-xs font-semibold leading-none whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-brand-600 text-white'
                  : 'text-stone-600 hover:bg-white/80 hover:text-stone-900'
              }`
            }
          >
            <SlidersHorizontal size={14} className="shrink-0" aria-hidden="true" />
            <span>
              Điều chỉnh tồn kho{dirtyDraftEntries.length > 0 ? ` (${dirtyDraftEntries.length})` : ''}
            </span>
          </NavLink>
          <NavLink
            to="/admin/quan-ly-kho/nhap-kho"
            className={({ isActive }) =>
              `inline-flex h-full shrink-0 items-center justify-center gap-1.5 px-4 text-xs font-semibold leading-none whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-brand-600 text-white'
                  : 'text-stone-600 hover:bg-white/80 hover:text-stone-900'
              }`
            }
          >
            <PackagePlus size={14} className="shrink-0" aria-hidden="true" />
            <span>Nhập kho{resolvedLines.length > 0 ? ` (${resolvedLines.length})` : ''}</span>
          </NavLink>
        </nav>
      </div>

      {error && <AdminAlert variant="error">{error}</AdminAlert>}

      {mode === 'import' && excelNotice && (
        <AdminAlert variant="success" onDismiss={() => setExcelNotice(null)}>
          <div className="font-semibold">
            Đã nạp {excelNotice.addedCount} quy cách từ file Excel vào danh sách nhập kho. Kiểm tra lại và nhấn XÁC NHẬN NHẬP KHO.
          </div>
          {excelNotice.skippedWarnings.length > 0 && (
            <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs text-amber-800">
              {excelNotice.skippedWarnings.slice(0, 5).map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
              {excelNotice.skippedWarnings.length > 5 && (
                <li>...và {excelNotice.skippedWarnings.length - 5} dòng bỏ qua khác.</li>
              )}
            </ul>
          )}
        </AdminAlert>
      )}

      {/* Filter & Sort Toolbar (Shared across all 3 pages) */}
      <div className="rounded-xl border border-stone-200/90 bg-white p-3.5 shadow-2xs">
        <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <input
                type="search"
                className="h-10 sm:h-9 w-full rounded-lg border border-stone-300 bg-white pl-9 pr-3 text-xs sm:text-sm text-stone-900 placeholder:text-stone-400 transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm mã quy cách, SKU, tên sản phẩm..."
                aria-label="Tìm mã quy cách, SKU hoặc tên sản phẩm"
              />
            </div>
            <select
              className="h-10 sm:h-9 w-full sm:w-48 shrink-0 rounded-lg border border-stone-300 bg-white px-3 text-xs font-semibold text-stone-800 transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              aria-label="Lọc theo danh mục"
            >
              <option value="ALL">Tất cả danh mục</option>
              {db.danh_muc.map((c) => (
                <option key={c.ma_danh_muc} value={c.ma_danh_muc}>
                  {c.ten_danh_muc}
                </option>
              ))}
            </select>
          </div>

          <div className="shrink-0">
            <AdminSortControl
              options={INVENTORY_SORT_OPTIONS}
              sortKey={sortKey}
              sortDir={sortDir}
              onChangeKey={setSortKey}
              onChangeDir={setSortDir}
            />
          </div>
        </div>
      </div>

      {/* PAGE 1: /admin/quan-ly-kho — XEM SẢN PHẨM TRONG KHO & TỒN KHO */}
      {mode === 'overview' && (
        <>
          <div className="card table-wrap admin-desktop-table">
            <table className="data-table admin-table">
              <thead>
                <tr>
                  <SortableTh
                    label="SKU"
                    sortKey="sku"
                    activeKey={sortKey}
                    direction={sortDir}
                    onSort={handleSortCol}
                    style={{ width: 130 }}
                  />
                  <SortableTh
                    label={`Sản phẩm (${filteredCatalog.length})`}
                    sortKey="name"
                    activeKey={sortKey}
                    direction={sortDir}
                    onSort={handleSortCol}
                  />
                  <SortableTh
                    label="Quy cách"
                    sortKey="variant"
                    activeKey={sortKey}
                    direction={sortDir}
                    onSort={handleSortCol}
                    style={{ width: 170 }}
                  />
                  <SortableTh
                    label="Giá bán"
                    sortKey="price"
                    activeKey={sortKey}
                    direction={sortDir}
                    onSort={handleSortCol}
                    align="right"
                    style={{ width: 130 }}
                  />
                  <SortableTh
                    label="Tồn kho"
                    sortKey="stock"
                    activeKey={sortKey}
                    direction={sortDir}
                    onSort={handleSortCol}
                    align="right"
                    style={{ width: 120 }}
                  />
                  <th style={{ textAlign: 'right', width: 210 }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredCatalog.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      style={{ textAlign: 'center', padding: 28, color: 'var(--admin-text-muted)' }}
                    >
                      Không tìm thấy quy cách sản phẩm phù hợp.
                    </td>
                  </tr>
                ) : (
                  filteredCatalog.map(({ qc, sp }) => (
                    <tr key={qc.ma_quy_cach}>
                      <td className="whitespace-nowrap">
                        <code className="font-mono text-xs font-bold text-stone-800">{qc.sku}</code>
                        <div className="text-[11px] text-stone-400">#{qc.ma_quy_cach}</div>
                      </td>
                      <td>
                        <div className="flex min-w-0 items-center gap-2.5">
                          <img
                            src={getVariantPrimaryImage(db, qc.ma_quy_cach)}
                            alt={`${sp.ten_san_pham} - ${qc.ten_quy_cach}`}
                            onError={handleImageError}
                            className="h-10 w-10 shrink-0 rounded-md border border-stone-200 object-cover"
                          />
                          <Link
                            to={`/admin/quan-ly-san-pham/${sp.ma_san_pham}`}
                            className="line-clamp-1 font-bold text-stone-900 hover:text-brand-700"
                          >
                            {sp.ten_san_pham}
                          </Link>
                        </div>
                      </td>
                      <td className="text-xs font-medium text-stone-600">{qc.ten_quy_cach}</td>
                      <td className="whitespace-nowrap text-right font-bold text-stone-900 tabular-nums">
                        {formatVND(qc.gia_ban)}
                      </td>
                      <td className="whitespace-nowrap text-right">
                        {qc.so_luong_ton === 0 ? (
                          <span className="inline-flex items-center rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-700 tabular-nums">
                            0 (Hết hàng)
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-xs font-bold text-stone-900 tabular-nums">
                            {qc.so_luong_ton.toLocaleString('vi-VN')}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Link
                            to={`/admin/quan-ly-kho/dieu-chinh?q=${encodeURIComponent(qc.sku)}`}
                            className="btn btn-outline btn-sm"
                          >
                            <SlidersHorizontal size={13} /> Điều chỉnh
                          </Link>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() =>
                              navigate('/admin/quan-ly-kho/nhap-kho', {
                                state: { preselectVariantId: qc.ma_quy_cach },
                              })
                            }
                          >
                            <PackagePlus size={13} /> Nhập kho
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Overview Cards */}
          <div className="admin-mobile-cards">
            {filteredCatalog.length === 0 ? (
              <div className="card p-6 text-center text-sm text-stone-500">
                Không tìm thấy quy cách sản phẩm phù hợp.
              </div>
            ) : (
              filteredCatalog.map(({ qc, sp }) => (
                <div key={qc.ma_quy_cach} className="card space-y-3 p-3.5">
                  <div className="flex items-start gap-2.5">
                    <img
                      src={getVariantPrimaryImage(db, qc.ma_quy_cach)}
                      alt={sp.ten_san_pham}
                      onError={handleImageError}
                      className="h-11 w-11 shrink-0 rounded-md border border-stone-200 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/admin/quan-ly-san-pham/${sp.ma_san_pham}`}
                        className="line-clamp-1 block text-sm font-bold text-stone-900 hover:text-brand-700"
                      >
                        {sp.ten_san_pham}
                      </Link>
                      <div className="text-xs text-stone-500">
                        <code className="font-mono font-semibold text-stone-700">{qc.sku}</code> ·{' '}
                        {qc.ten_quy_cach} · {formatVND(qc.gia_ban)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-stone-100 pt-2.5">
                    <div className="text-xs text-stone-600">
                      Tồn kho:{' '}
                      <strong
                        className={`tabular-nums ${
                          qc.so_luong_ton === 0 ? 'text-red-700' : 'text-stone-900'
                        }`}
                      >
                        {qc.so_luong_ton.toLocaleString('vi-VN')}
                      </strong>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Link
                        to={`/admin/quan-ly-kho/dieu-chinh?q=${encodeURIComponent(qc.sku)}`}
                        className="btn btn-outline btn-sm"
                      >
                        <SlidersHorizontal size={13} /> Điều chỉnh
                      </Link>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() =>
                          navigate('/admin/quan-ly-kho/nhap-kho', {
                            state: { preselectVariantId: qc.ma_quy_cach },
                          })
                        }
                      >
                        <PackagePlus size={13} /> Nhập
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* PAGE 2: /admin/quan-ly-kho/dieu-chinh — ĐIỀU CHỈNH TỒN KHO */}
      {mode === 'adjust' && (
        <>
          <div className="card table-wrap admin-desktop-table">
            <table className="data-table admin-table">
              <thead>
                <tr>
                  <SortableTh
                    label="SKU"
                    sortKey="sku"
                    activeKey={sortKey}
                    direction={sortDir}
                    onSort={handleSortCol}
                    style={{ width: 130 }}
                  />
                  <SortableTh
                    label={`Sản phẩm (${filteredCatalog.length})`}
                    sortKey="name"
                    activeKey={sortKey}
                    direction={sortDir}
                    onSort={handleSortCol}
                  />
                  <SortableTh
                    label="Quy cách"
                    sortKey="variant"
                    activeKey={sortKey}
                    direction={sortDir}
                    onSort={handleSortCol}
                    style={{ width: 165 }}
                  />
                  <SortableTh
                    label="Tồn hiện tại"
                    sortKey="stock"
                    activeKey={sortKey}
                    direction={sortDir}
                    onSort={handleSortCol}
                    align="right"
                    style={{ width: 115 }}
                  />
                  <th style={{ textAlign: 'center', width: 190 }}>Số lượng mới</th>
                  <th style={{ textAlign: 'right', width: 165 }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredCatalog.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      style={{ textAlign: 'center', padding: 28, color: 'var(--admin-text-muted)' }}
                    >
                      Không tìm thấy quy cách sản phẩm phù hợp.
                    </td>
                  </tr>
                ) : (
                  filteredCatalog.map(({ qc, sp }) => {
                    const draft = getDraftStock(qc.ma_quy_cach, qc.so_luong_ton);
                    const isDirty = draft !== qc.so_luong_ton;
                    const diff = draft - qc.so_luong_ton;
                    return (
                      <tr key={qc.ma_quy_cach} className={isDirty ? 'bg-brand-50/30' : undefined}>
                        <td className="whitespace-nowrap">
                          <code className="font-mono text-xs font-bold text-stone-800">{qc.sku}</code>
                          <div className="text-[11px] text-stone-400">#{qc.ma_quy_cach}</div>
                        </td>
                        <td>
                          <div className="flex min-w-0 items-center gap-2.5">
                            <img
                              src={getVariantPrimaryImage(db, qc.ma_quy_cach)}
                              alt={`${sp.ten_san_pham} - ${qc.ten_quy_cach}`}
                              onError={handleImageError}
                              className="h-10 w-10 shrink-0 rounded-md border border-stone-200 object-cover"
                            />
                            <Link
                              to={`/admin/quan-ly-san-pham/${sp.ma_san_pham}`}
                              className="line-clamp-1 font-bold text-stone-900 hover:text-brand-700"
                            >
                              {sp.ten_san_pham}
                            </Link>
                          </div>
                        </td>
                        <td className="text-xs font-medium text-stone-600">{qc.ten_quy_cach}</td>
                        <td className="whitespace-nowrap text-right font-bold text-stone-700 tabular-nums">
                          {qc.so_luong_ton.toLocaleString('vi-VN')}
                          {isDirty && (
                            <span
                              className={`ml-1.5 text-[11px] font-bold ${
                                diff > 0 ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              ({diff > 0 ? `+${diff}` : diff})
                            </span>
                          )}
                        </td>
                        <td className="text-center">
                          <div className="inline-flex items-center overflow-hidden rounded-lg border border-stone-200 bg-white p-0">
                            <button
                              type="button"
                              className="grid h-8 w-8 place-items-center text-stone-600 hover:bg-stone-100"
                              aria-label="Giảm tồn kho"
                              onClick={() => setDraftStock(qc.ma_quy_cach, Math.max(0, draft - 1))}
                            >
                              <Minus size={13} />
                            </button>
                            <input
                              type="text"
                              inputMode="numeric"
                              aria-label={`Số lượng tồn kho của ${qc.sku}`}
                              className={`h-8 w-16 border-x border-stone-200 bg-white text-center text-xs font-bold outline-none tabular-nums ${
                                isDirty ? 'bg-brand-50/50 text-brand-700' : 'text-stone-900'
                              }`}
                              value={String(draft)}
                              onChange={(e) =>
                                setDraftStock(qc.ma_quy_cach, parseNonNegativeIntInput(e.target.value))
                              }
                            />
                            <button
                              type="button"
                              className="grid h-8 w-8 place-items-center text-stone-600 hover:bg-stone-100"
                              aria-label="Tăng tồn kho"
                              onClick={() => setDraftStock(qc.ma_quy_cach, draft + 1)}
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                        </td>
                        <td className="whitespace-nowrap text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {isDirty ? (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={() => handleSaveStock(qc.ma_quy_cach, qc.so_luong_ton)}
                                >
                                  <Save size={13} /> Lưu
                                </button>
                                <button
                                  type="button"
                                  className="admin-icon-btn"
                                  title="Hoàn tác"
                                  aria-label="Hoàn tác số lượng"
                                  onClick={() => handleResetDraft(qc.ma_quy_cach)}
                                >
                                  <RotateCcw size={13} />
                                </button>
                              </>
                            ) : (
                              <span className="text-xs text-stone-400">Chưa thay đổi</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Adjust Cards */}
          <div className="admin-mobile-cards">
            {filteredCatalog.length === 0 ? (
              <div className="card p-6 text-center text-sm text-stone-500">
                Không tìm thấy quy cách sản phẩm phù hợp.
              </div>
            ) : (
              filteredCatalog.map(({ qc, sp }) => {
                const draft = getDraftStock(qc.ma_quy_cach, qc.so_luong_ton);
                const isDirty = draft !== qc.so_luong_ton;
                return (
                  <div key={qc.ma_quy_cach} className="card space-y-3 p-3.5">
                    <div className="flex items-start gap-2.5">
                      <img
                        src={getVariantPrimaryImage(db, qc.ma_quy_cach)}
                        alt={sp.ten_san_pham}
                        onError={handleImageError}
                        className="h-11 w-11 shrink-0 rounded-md border border-stone-200 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <strong className="line-clamp-1 block text-sm font-bold text-stone-900">
                          {sp.ten_san_pham}
                        </strong>
                        <div className="text-xs text-stone-500">
                          <code className="font-mono font-semibold text-stone-700">{qc.sku}</code> ·{' '}
                          {qc.ten_quy_cach} · Tồn: {qc.so_luong_ton}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-stone-100 pt-2.5">
                      <div className="inline-flex items-center overflow-hidden rounded-lg border border-stone-200 bg-white p-0">
                        <button
                          type="button"
                          className="grid h-8 w-8 place-items-center text-stone-600"
                          onClick={() => setDraftStock(qc.ma_quy_cach, Math.max(0, draft - 1))}
                          aria-label="Giảm tồn kho"
                        >
                          <Minus size={13} />
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-label={`Số lượng tồn kho của ${qc.sku}`}
                          className="h-8 w-16 border-x border-stone-200 text-center text-xs font-bold tabular-nums outline-none"
                          value={String(draft)}
                          onChange={(e) =>
                            setDraftStock(qc.ma_quy_cach, parseNonNegativeIntInput(e.target.value))
                          }
                        />
                        <button
                          type="button"
                          className="grid h-8 w-8 place-items-center text-stone-600"
                          onClick={() => setDraftStock(qc.ma_quy_cach, draft + 1)}
                          aria-label="Tăng tồn kho"
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                      {isDirty ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleSaveStock(qc.ma_quy_cach, qc.so_luong_ton)}
                          >
                            <Save size={13} /> Lưu
                          </button>
                          <button
                            type="button"
                            className="admin-icon-btn"
                            title="Hoàn tác"
                            aria-label="Hoàn tác số lượng"
                            onClick={() => handleResetDraft(qc.ma_quy_cach)}
                          >
                            <RotateCcw size={13} />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-stone-400">Chưa thay đổi</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {/* PAGE 3: /admin/quan-ly-kho/nhap-kho — NHẬP KHO */}
      {mode === 'import' && (
        <form
          onSubmit={handleRequestSubmit}
          className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)]"
        >
          {/* Left: Catalog Picker */}
          <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-stone-900">
                <Package size={16} className="text-brand-700" />
                <span>Chọn hàng hóa cần nhập</span>
              </h2>
              <span className="text-xs font-semibold text-stone-500 tabular-nums">
                {filteredCatalog.length}/{variantCatalog.length} quy cách
              </span>
            </div>

            <div className="max-h-[580px] divide-y divide-stone-100 overflow-y-auto overscroll-contain">
              {filteredCatalog.length === 0 ? (
                <div className="px-4 py-10 text-center text-sm text-stone-500">
                  Không tìm thấy quy cách sản phẩm phù hợp.
                </div>
              ) : (
                filteredCatalog.map(({ qc, sp }) => {
                  const inDraft = selectedIds.has(qc.ma_quy_cach);
                  return (
                    <div
                      key={qc.ma_quy_cach}
                      className={`flex items-center gap-3 px-4 py-3 transition-colors ${
                        inDraft ? 'bg-emerald-50/50' : 'hover:bg-stone-50'
                      }`}
                    >
                      <img
                        src={getVariantPrimaryImage(db, qc.ma_quy_cach)}
                        alt={`${sp.ten_san_pham} - ${qc.ten_quy_cach}`}
                        onError={handleImageError}
                        className="h-11 w-11 shrink-0 rounded-md border border-stone-200 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <strong className="line-clamp-1 block text-sm font-bold text-stone-900">
                          {sp.ten_san_pham}
                        </strong>
                        <div className="mt-0.5 truncate text-xs text-stone-500">
                          <span className="font-mono font-bold text-brand-700">#{qc.ma_quy_cach}</span>{' '}
                          ·{' '}
                          <code className="font-mono text-[11px] font-semibold text-stone-700">
                            {qc.sku}
                          </code>{' '}
                          · {qc.ten_quy_cach} · {formatVND(qc.gia_ban)}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-bold text-stone-700 tabular-nums">
                          Tồn: {qc.so_luong_ton}
                        </span>
                        <button
                          type="button"
                          aria-pressed={inDraft}
                          title={inDraft ? 'Nhấn để hủy chọn' : 'Nhấn để thêm vào danh sách nhập kho'}
                          className={`btn btn-sm ${
                            inDraft ? 'btn-primary' : 'btn-outline'
                          }`}
                          onClick={() => toggleLine(qc.ma_quy_cach)}
                        >
                          {inDraft ? (
                            <>
                              <Check size={13} /> Đã chọn
                            </>
                          ) : (
                            <>
                              <Plus size={13} /> Thêm
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Sticky Selected Import List */}
          <div className="overflow-hidden rounded-xl border border-stone-200 bg-white lg:sticky lg:top-20">
            <div className="flex items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-stone-900">
                <PackagePlus size={16} className="text-brand-700" />
                <span>Danh sách nhập kho ({resolvedLines.length})</span>
              </h2>
              {resolvedLines.length > 0 && (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs font-bold text-stone-500 hover:text-red-700"
                  onClick={() => {
                    setLines([]);
                    setSupplier('');
                    setExcelNotice(null);
                  }}
                >
                  <RotateCcw size={13} /> Xóa hết
                </button>
              )}
            </div>

            {resolvedLines.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <div className="mx-auto grid h-11 w-11 place-items-center rounded-lg bg-stone-100 text-stone-400">
                  <PackagePlus size={22} />
                </div>
                <p className="mt-3 text-sm font-semibold text-stone-700">Chưa chọn quy cách nào</p>
                <p className="mt-1 text-xs text-stone-500">
                  Nhấn <strong>+ Thêm</strong> ở cột bên trái hoặc bấm <strong>Nhập file Excel</strong> để tải nhanh danh sách.
                </p>
              </div>
            ) : (
              <>
                <label className="block border-b border-stone-200 p-3.5 text-xs font-semibold text-stone-700">
                  Nhà cung cấp
                  <input required maxLength={255} value={supplier} onChange={(e) => setSupplier(e.target.value)}
                    placeholder="Tên nhà cung cấp" className="form-input mt-1" />
                </label>
                <div className="max-h-[420px] divide-y divide-stone-100 overflow-y-auto overscroll-contain">
                  {resolvedLines.map(({ line, qc, sp }) => (
                    <div key={qc.ma_quy_cach} className="space-y-2.5 p-3.5">
                      <div className="flex items-start gap-2.5">
                        <img
                          src={getVariantPrimaryImage(db, qc.ma_quy_cach)}
                          alt={sp.ten_san_pham}
                          onError={handleImageError}
                          className="h-10 w-10 shrink-0 rounded-md border border-stone-200 object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <strong className="line-clamp-1 block text-xs font-bold text-stone-900">
                            {sp.ten_san_pham}
                          </strong>
                          <div className="truncate text-[11px] text-stone-500">
                            <span className="font-mono font-bold text-brand-700">#{qc.ma_quy_cach}</span> ·{' '}
                            <code className="font-mono">{qc.sku}</code> · {qc.ten_quy_cach}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="admin-icon-btn is-danger"
                          title="Xóa khỏi danh sách"
                          aria-label={`Xóa ${sp.ten_san_pham}`}
                          onClick={() => removeLine(qc.ma_quy_cach)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div className="text-xs text-stone-500 tabular-nums">
                          Tồn: <span className="font-semibold text-stone-700">{qc.so_luong_ton}</span>
                          <span className="mx-1.5 text-stone-400">→</span>
                          <strong className="text-brand-700">
                            {qc.so_luong_ton + (line.so_luong_nhap || 0)}
                          </strong>
                        </div>

                        <div className="inline-flex items-center overflow-hidden rounded-lg border border-stone-200 bg-white p-0">
                          <button
                            type="button"
                            className="grid h-8 w-8 place-items-center text-stone-600 hover:bg-stone-100"
                            aria-label="Giảm số lượng nhập"
                            onClick={() => stepLine(qc.ma_quy_cach, -1)}
                          >
                            <Minus size={13} />
                          </button>
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[1-9][0-9]*"
                            required
                            placeholder="≥ 1"
                            aria-label="Số lượng nhập"
                            className="h-8 w-16 border-x border-stone-200 bg-white text-center text-xs font-bold text-stone-900 outline-none tabular-nums"
                            value={line.so_luong_nhap > 0 ? String(line.so_luong_nhap) : ''}
                            onChange={(e) =>
                              updateLine(qc.ma_quy_cach, parsePositiveIntInput(e.target.value))
                            }
                          />
                          <button
                            type="button"
                            className="grid h-8 w-8 place-items-center text-stone-600 hover:bg-stone-100"
                            aria-label="Tăng số lượng nhập"
                            onClick={() => stepLine(qc.ma_quy_cach, 1)}
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                      <label className="flex items-center justify-between gap-2 text-xs font-semibold text-stone-700">
                        Đơn giá nhập (đ)
                        <input
                          type="number" required min={1} max={1000000000} step={1} inputMode="numeric"
                          aria-label={`Đơn giá nhập ${qc.sku}`}
                          className="w-36 rounded border border-stone-300 px-2 py-1.5 text-right tabular-nums"
                          value={line.don_gia_nhap ?? ''}
                          onChange={(e) => {
                            const price = e.target.value === '' ? undefined : e.target.valueAsNumber;
                            setLines(prev => prev.map(item => item.ma_quy_cach === qc.ma_quy_cach
                              ? { ...item, don_gia_nhap: price } : item));
                          }}
                        />
                      </label>
                    </div>
                  ))}
                </div>

                <div className="space-y-3 border-t border-stone-200 bg-stone-50 p-4">
                  <div className="flex items-center justify-between text-xs text-stone-600">
                    <span>Số quy cách nhập</span>
                    <strong className="text-stone-900 tabular-nums">{resolvedLines.length} quy cách</strong>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-stone-700">Tổng số lượng cộng thêm</span>
                    <strong className="text-base font-extrabold text-brand-700 tabular-nums">
                      +{totalImportQty.toLocaleString('vi-VN')} SP
                    </strong>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span>Tổng tiền nhập</span>
                    <strong>{resolvedLines.every(({line}) => line.don_gia_nhap) ? formatVND(totalImportCost) : 'Chưa đủ đơn giá'}</strong>
                  </div>
                  <button type="submit" disabled={importing} className="btn btn-primary w-full">
                    <PackagePlus size={16} /> XÁC NHẬN NHẬP KHO
                  </button>
                </div>
              </>
            )}
          </div>
        </form>
      )}

      <ConfirmDialog
        open={confirmSubmit}
        title="Xác nhận nhập hàng vào kho?"
        description={
          <>
            Hệ thống sẽ cộng thêm{' '}
            <strong>+{totalImportQty.toLocaleString('vi-VN')} sản phẩm</strong> ({resolvedLines.length}{' '}
            quy cách) vào số lượng tồn kho hiện tại. Tổng tiền nhập từ {supplier.trim()} là <strong>{formatVND(totalImportCost)}</strong>.
          </>
        }
        confirmLabel={importing ? 'Đang nhập kho…' : 'Xác nhận nhập kho'}
        variant="primary"
        onConfirm={handleConfirmImport}
        onCancel={() => { if (!importing) setConfirmSubmit(false); }}
      />
    </div>
  );
};
