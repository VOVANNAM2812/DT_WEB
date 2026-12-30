import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Eye,
  MapPin,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Star,
  StickyNote,
  Upload,
  User,
  XCircle,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import {
  AdminAlert,
  AdminOrderStatusBadge,
  AdminSortControl,
  AdminStatusBadge,
  compareValues,
  SortableTh,
  toggleSortState,
  type SortColumnOption,
  type SortDirection,
} from '../../components/admin/AdminUI';
import { TrangThaiDonHang } from '../../types';
import {
  formatDateTime,
  formatVND,
  getOrderItems,
  getOrderSubtotal,
  getOrderTotal,
  getVoucherLabel,
  getVariantPrimaryImage,
  handleImageError,
  ORDER_STATUS_META,
} from '../../utils/format';

const POST_CONFIRM_STATUSES: TrangThaiDonHang[] = [
  'da_xac_nhan',
  'dang_giao',
  'hoan_tat',
  'giao_that_bai',
  'da_hoan_hang',
  'da_huy',
];

type OrderListSortKey = 'code' | 'customer' | 'date' | 'status' | 'total';

const ORDER_CONFIRM_SORT_OPTIONS: SortColumnOption<Exclude<OrderListSortKey, 'status'>>[] = [
  { key: 'date', label: 'Ngày đặt', type: 'date' },
  { key: 'code', label: 'Mã đơn', type: 'text' },
  { key: 'customer', label: 'Người nhận', type: 'text' },
  { key: 'total', label: 'Tổng tiền', type: 'number' },
];

const ORDERS_SORT_OPTIONS: SortColumnOption<OrderListSortKey>[] = [
  { key: 'date', label: 'Ngày đặt', type: 'date' },
  { key: 'code', label: 'Mã đơn', type: 'text' },
  { key: 'customer', label: 'Khách hàng', type: 'text' },
  { key: 'status', label: 'Trạng thái', type: 'text' },
  { key: 'total', label: 'Tổng tiền', type: 'number' },
];

export const AdminOrderConfirmPage: React.FC = () => {
  const { db, updateOrderStatus, showToast } = useStore();
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<Exclude<OrderListSortKey, 'status'>>('date');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: React.ReactNode;
    confirmLabel: string;
    variant?: 'danger' | 'primary';
    onConfirm: () => void;
  } | null>(null);

  const pendingOrders = useMemo(
    () =>
      db.don_hang
        .filter((o) => o.trang_thai === 'cho_xac_nhan')
        .slice()
        .sort((a, b) => b.ngay_dat.localeCompare(a.ngay_dat) || b.ma_don_hang - a.ma_don_hang),
    [db.don_hang]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = !q
      ? pendingOrders
      : pendingOrders.filter((o) =>
          `${o.ma_tra_cuu} ${o.ten_nguoi_nhan} ${o.so_dien_thoai_nhan} ${o.dia_chi_giao}`
            .toLowerCase()
            .includes(q)
        );
    return list.slice().sort((a, b) => {
      if (sortKey === 'code') return compareValues(a.ma_tra_cuu, b.ma_tra_cuu, sortDir);
      if (sortKey === 'customer') return compareValues(a.ten_nguoi_nhan, b.ten_nguoi_nhan, sortDir);
      if (sortKey === 'total') return compareValues(getOrderTotal(db, a), getOrderTotal(db, b), sortDir);
      return compareValues(a.ngay_dat, b.ngay_dat, sortDir);
    });
  }, [db, pendingOrders, search, sortKey, sortDir]);

  const totalPendingValue = useMemo(
    () => pendingOrders.reduce((sum, o) => sum + getOrderTotal(db, o), 0),
    [db, pendingOrders]
  );

  const totalPendingItems = useMemo(
    () =>
      pendingOrders.reduce(
        (sum, o) =>
          sum + getOrderItems(db, o.ma_don_hang).reduce((s, it) => s + it.so_luong, 0),
        0
      ),
    [db, pendingOrders]
  );

  const filteredIds = filtered.map((o) => o.ma_don_hang);
  const allFilteredSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));

  const toggleOne = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const handleConfirmOne = (orderId: number) => {
    updateOrderStatus(orderId, 'da_xac_nhan');
    setSelectedIds((prev) => prev.filter((id) => id !== orderId));
  };

  const requestCancelOne = (orderId: number, orderCode: string) => {
    setConfirmState({
      title: 'Hủy đơn hàng mới?',
      description: (
        <>
          Bạn có chắc chắn muốn hủy đơn hàng <strong>{orderCode}</strong> không? Đơn đang chờ xác nhận nên tồn kho sẽ giữ nguyên.
        </>
      ),
      confirmLabel: 'Hủy đơn hàng',
      variant: 'danger',
      onConfirm: () => {
        updateOrderStatus(orderId, 'da_huy');
        setSelectedIds((prev) => prev.filter((id) => id !== orderId));
        setConfirmState(null);
      },
    });
  };

  const requestBulkAction = (targetStatus: 'da_xac_nhan' | 'da_huy') => {
    const targets = pendingOrders.filter((o) => selectedIds.includes(o.ma_don_hang));
    if (targets.length === 0) {
      showToast('Vui lòng chọn ít nhất một đơn hàng chờ xác nhận.');
      return;
    }

    const isCancel = targetStatus === 'da_huy';
    setConfirmState({
      title: isCancel
        ? `Hủy ${targets.length} đơn hàng đã chọn?`
        : `Xác nhận ${targets.length} đơn hàng đã chọn?`,
      description: isCancel ? (
        <>
          Bạn có chắc chắn muốn hủy <strong>{targets.length} đơn hàng mới</strong> này không? Đơn đang chờ xác nhận nên tồn kho sẽ giữ nguyên.
        </>
      ) : (
        <>
          Xác nhận <strong>{targets.length} đơn hàng</strong> và chuyển sang danh sách quản lý đơn hàng để tiến hành giao vận?
        </>
      ),
      confirmLabel: isCancel ? `Hủy (${targets.length})` : `Xác nhận (${targets.length})`,
      variant: isCancel ? 'danger' : 'primary',
      onConfirm: async () => {
        for (const o of targets) await updateOrderStatus(o.ma_don_hang, targetStatus);
        setSelectedIds([]);
        setConfirmState(null);
      },
    });
  };

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Xác nhận đơn hàng mới ({pendingOrders.length})</h1>
          <p className="admin-page-subtitle">
            Tiếp nhận đơn mới từ khách hàng — kiểm tra thông tin, xác nhận để chuyển sang quản lý giao vận hoặc hủy đơn
          </p>
        </div>
        <div className="admin-page-actions">
          <Link to="/admin/don-hang" className="btn btn-outline btn-sm">
            Quản lý đơn hàng →
          </Link>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
            Đơn chờ xác nhận
          </span>
          <strong className="mt-1 block text-2xl font-extrabold text-amber-600">
            {pendingOrders.length}
          </strong>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
            Tổng số lượng sản phẩm
          </span>
          <strong className="mt-1 block text-2xl font-extrabold text-stone-900">
            {totalPendingItems}
          </strong>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
            Tổng giá trị chờ duyệt
          </span>
          <strong className="mt-1 block text-2xl font-extrabold text-brand-700">
            {formatVND(totalPendingValue)}
          </strong>
        </div>
      </div>

      {/* Search & Select All */}
      {pendingOrders.length > 0 && (
        <div className="card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" style={{ padding: 14 }}>
          <input
            className="form-input sm:max-w-md"
            placeholder="Tìm theo mã đơn / tên người nhận / SĐT / địa chỉ..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="flex flex-wrap items-center gap-3">
            <AdminSortControl
              options={ORDER_CONFIRM_SORT_OPTIONS}
              sortKey={sortKey}
              sortDir={sortDir}
              onChangeKey={setSortKey}
              onChangeDir={setSortDir}
            />
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-stone-700">
              <input
                type="checkbox"
                className="admin-check"
                checked={allFilteredSelected}
                onChange={toggleAll}
              />
              <span>Chọn tất cả ({filtered.length})</span>
            </label>
          </div>
        </div>
      )}

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="admin-bulk-bar">
          <strong>Đã chọn {selectedIds.length} đơn hàng mới</strong>
          <div className="admin-bulk-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => requestBulkAction('da_xac_nhan')}
            >
              <Check size={14} /> Xác nhận đã chọn
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => requestBulkAction('da_huy')}
            >
              <XCircle size={14} /> Hủy đã chọn
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setSelectedIds([])}
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {/* Pending Order Cards */}
      {pendingOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-stone-200 bg-white px-6 py-14 text-center">
          <div className="grid h-14 w-14 place-items-center rounded-xl bg-emerald-50 text-brand-700">
            <CheckCircle2 size={28} />
          </div>
          <h3 className="mt-4 text-base font-extrabold text-stone-900">
            Không có đơn hàng mới nào cần xác nhận
          </h3>
          <p className="mt-1 max-w-md text-sm text-stone-500">
            Khi khách hàng đặt đơn mới, thông tin đơn hàng sẽ hiển thị ngay tại đây để bạn xác nhận hoặc hủy.
          </p>
          <Link to="/admin/don-hang" className="btn btn-outline btn-sm mt-4">
            Xem danh sách đơn hàng đã tiếp nhận
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white px-6 py-10 text-center text-sm text-stone-500">
          Không tìm thấy đơn hàng mới phù hợp với từ khóa &ldquo;{search}&rdquo;.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((o) => {
            const items = getOrderItems(db, o.ma_don_hang);
            const subtotal = getOrderSubtotal(db, o.ma_don_hang);
            const total = getOrderTotal(db, o);
            const isSelected = selectedIds.includes(o.ma_don_hang);

            return (
              <div
                key={o.ma_don_hang}
                className={`overflow-hidden rounded-xl border bg-white transition-colors ${
                  isSelected ? 'border-brand-600 ring-1 ring-brand-600/20' : 'border-stone-200'
                }`}
              >
                {/* Order Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-stone-50 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        className="admin-check"
                        checked={isSelected}
                        onChange={() => toggleOne(o.ma_don_hang)}
                        aria-label={`Chọn đơn ${o.ma_tra_cuu}`}
                      />
                      <strong className="font-mono text-sm font-extrabold text-stone-900">
                        {o.ma_tra_cuu}
                      </strong>
                    </label>
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                      <ClipboardCheck size={13} /> Chờ xác nhận
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-500">
                      <Clock size={13} /> {formatDateTime(o.ngay_dat)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-stone-500">Tổng thanh toán:</span>
                    <strong className="text-base font-extrabold text-brand-700">
                      {formatVND(total)}
                    </strong>
                  </div>
                </div>

                {/* Order Card Body */}
                <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                  {/* Product Items */}
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-500">
                      <Package size={14} /> Sản phẩm đặt mua ({items.length})
                    </div>
                    <div className="max-h-72 overflow-y-auto overscroll-contain divide-y divide-stone-100 rounded-lg border border-stone-200/80">
                      {items.map((it) => (
                        <div
                          key={`${it.ma_don_hang}-${it.ma_quy_cach}`}
                          className="flex items-center gap-3 p-2.5"
                        >
                          <img
                            src={getVariantPrimaryImage(db, it.ma_quy_cach)}
                            alt={it.ten_san_pham_luc_dat}
                            onError={handleImageError}
                            className="h-12 w-12 shrink-0 rounded-md border border-stone-200 object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <strong className="line-clamp-1 block text-sm font-bold text-stone-900">
                              {it.ten_san_pham_luc_dat}
                            </strong>
                            <div className="text-xs text-stone-500">
                              Quy cách: {it.ten_quy_cach_luc_dat}
                            </div>
                            <div className="text-xs font-medium text-stone-600">
                              {formatVND(it.don_gia_luc_dat)} × {it.so_luong}
                            </div>
                          </div>
                          <strong className="whitespace-nowrap text-sm font-bold text-stone-900">
                            {formatVND(it.don_gia_luc_dat * it.so_luong)}
                          </strong>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Customer & Delivery Info */}
                  <div className="flex flex-col justify-between gap-3 rounded-lg border border-stone-200/80 bg-stone-50/70 p-3.5">
                    <div className="space-y-2 text-sm">
                      <div className="text-xs font-bold uppercase tracking-wider text-stone-500">
                        Thông tin giao hàng
                      </div>
                      <div className="flex items-start gap-2">
                        <User size={15} className="mt-0.5 shrink-0 text-stone-400" />
                        <strong className="text-stone-900">{o.ten_nguoi_nhan}</strong>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone size={15} className="shrink-0 text-stone-400" />
                        <code className="font-mono text-xs font-semibold text-stone-700">
                          {o.so_dien_thoai_nhan}
                        </code>
                      </div>
                      <div className="flex items-start gap-2">
                        <MapPin size={15} className="mt-0.5 shrink-0 text-stone-400" />
                        <span className="text-xs leading-relaxed text-stone-600">
                          {o.dia_chi_giao}
                        </span>
                      </div>
                      {o.ghi_chu && (
                        <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50/70 px-2.5 py-2 text-xs text-amber-900">
                          <StickyNote size={14} className="mt-0.5 shrink-0 text-amber-600" />
                          <span>
                            <strong>Ghi chú:</strong> {o.ghi_chu}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1 border-t border-stone-200 pt-2.5 text-xs">
                      <div className="flex justify-between text-stone-600">
                        <span>Tạm tính</span>
                        <strong className="text-stone-800">{formatVND(subtotal)}</strong>
                      </div>
                      <div className="flex justify-between text-stone-600">
                        <span>Phí giao hàng</span>
                        <strong className="text-stone-800">{formatVND(o.phi_giao_hang)}</strong>
                      </div>
                      {o.vouchers?.map((v) => (
                        <div key={v.ma_voucher} className="flex justify-between gap-3 text-emerald-700">
                          <span>{getVoucherLabel(v)}</span>
                          <strong className="whitespace-nowrap">−{formatVND(v.so_tien_giam)}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Order Card Footer Actions */}
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-stone-200 bg-stone-50/60 px-4 py-3">
                  <Link
                    to={`/admin/don-hang/${o.ma_don_hang}`}
                    className="btn btn-outline btn-sm"
                  >
                    <Eye size={14} /> Xem chi tiết
                  </Link>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => requestCancelOne(o.ma_don_hang, o.ma_tra_cuu)}
                  >
                    <XCircle size={14} /> Hủy đơn
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleConfirmOne(o.ma_don_hang)}
                  >
                    <Check size={14} /> Xác nhận đơn
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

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

export const AdminOrdersPage: React.FC = () => {
  const { db, updateOrderStatus, showToast } = useStore();
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<'ALL' | TrangThaiDonHang>('ALL');
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<OrderListSortKey>('date');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: React.ReactNode;
    confirmLabel: string;
    variant?: 'danger' | 'primary';
    onConfirm: () => void;
  } | null>(null);

  const managedOrders = useMemo(
    () =>
      db.don_hang
        .filter((o) => o.trang_thai !== 'cho_xac_nhan')
        .slice()
        .sort((a, b) => b.ngay_dat.localeCompare(a.ngay_dat) || b.ma_don_hang - a.ma_don_hang),
    [db.don_hang]
  );

  const pendingOrderCount = useMemo(
    () => db.don_hang.filter((o) => o.trang_thai === 'cho_xac_nhan').length,
    [db.don_hang]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = managedOrders.filter((o) => {
      if (statusFilter !== 'ALL' && o.trang_thai !== statusFilter) return false;
      if (
        q &&
        !`${o.ma_tra_cuu} ${o.ten_nguoi_nhan} ${o.so_dien_thoai_nhan}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return list.slice().sort((a, b) => {
      if (sortKey === 'code') return compareValues(a.ma_tra_cuu, b.ma_tra_cuu, sortDir);
      if (sortKey === 'customer') return compareValues(a.ten_nguoi_nhan, b.ten_nguoi_nhan, sortDir);
      if (sortKey === 'status') {
        return compareValues(ORDER_STATUS_META[a.trang_thai].label, ORDER_STATUS_META[b.trang_thai].label, sortDir);
      }
      if (sortKey === 'total') return compareValues(getOrderTotal(db, a), getOrderTotal(db, b), sortDir);
      return compareValues(a.ngay_dat, b.ngay_dat, sortDir);
    });
  }, [db, managedOrders, statusFilter, search, sortKey, sortDir]);

  const handleSortCol = (key: OrderListSortKey) => {
    const next = toggleSortState(sortKey, sortDir, key);
    setSortKey(next.key);
    setSortDir(next.dir);
  };

  const countByStatus = (st: TrangThaiDonHang) =>
    managedOrders.filter((o) => o.trang_thai === st).length;

  const filteredIds = filtered.map((o) => o.ma_don_hang);
  const allFilteredSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));

  const toggleOne = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const requestBulkStatus = (targetStatus: TrangThaiDonHang) => {
    const targets = managedOrders.filter((o) => {
      if (!selectedIds.includes(o.ma_don_hang)) return false;
      if (targetStatus === 'dang_giao') return o.trang_thai === 'da_xac_nhan';
      return false;
    });

    if (targets.length === 0) {
      showToast('Không có đơn hàng phù hợp trong danh sách đã chọn.');
      return;
    }

    const labelMap: Record<TrangThaiDonHang, string> = {
      cho_xac_nhan: 'Chờ xác nhận',
      da_xac_nhan: 'Xác nhận đơn',
      dang_giao: 'Chuyển Đang giao',
      hoan_tat: 'Hoàn tất',
      giao_that_bai: 'Giao thất bại',
      da_hoan_hang: 'Đã hoàn hàng',
      da_huy: 'Hủy đơn',
    };

    setConfirmState({
      title: `${labelMap[targetStatus]} (${targets.length} đơn)?`,
      description: (
        <>
          Bạn có chắc chắn muốn chuyển <strong>{targets.length} đơn hàng</strong> đã chọn sang trạng thái{' '}
          <strong>{ORDER_STATUS_META[targetStatus].label}</strong> không?
        </>
      ),
      confirmLabel: `${labelMap[targetStatus]} (${targets.length})`,
      variant: targetStatus === 'da_huy' ? 'danger' : 'primary',
      onConfirm: async () => {
        for (const o of targets) await updateOrderStatus(o.ma_don_hang, targetStatus);
        setSelectedIds([]);
        setConfirmState(null);
      },
    });
  };

  const handleExportOrders = () => {
    const listToExport =
      selectedIds.length > 0
        ? filtered.filter((o) => selectedIds.includes(o.ma_don_hang))
        : filtered;
    const blob = new Blob([JSON.stringify(listToExport, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'don_hang.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Đã xuất ${listToExport.length} đơn hàng ra don_hang.json`);
  };

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Quản lý đơn hàng ({filtered.length}/{managedOrders.length})</h1>
          <p className="admin-page-subtitle">
            Theo dõi và cập nhật vận chuyển các đơn đã tiếp nhận (đơn mới chờ duyệt được xử lý tại trang Xác nhận đơn)
          </p>
        </div>
        <div className="admin-page-actions">
          {pendingOrderCount > 0 && (
            <Link to="/admin/xac-nhan-don" className="btn btn-primary btn-sm">
              <ClipboardCheck size={14} /> Xác nhận đơn mới ({pendingOrderCount})
            </Link>
          )}
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExportOrders}>
            <Download size={14} /> {selectedIds.length > 0 ? `XUẤT ${selectedIds.length} ĐƠN` : 'XUẤT DANH SÁCH'}
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="kpi-grid" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <span>Tổng đơn đã tiếp nhận</span>
          <strong>{managedOrders.length}</strong>
        </div>
        <div className="kpi-card">
          <span>Đã xác nhận</span>
          <strong>{countByStatus('da_xac_nhan')}</strong>
        </div>
        <div className="kpi-card">
          <span>Đang giao hàng</span>
          <strong>{countByStatus('dang_giao')}</strong>
        </div>
        <div className="kpi-card">
          <span>Hoàn tất</span>
          <strong>{countByStatus('hoan_tat')}</strong>
        </div>
      </div>

      {/* Filter Pills + Search Bar */}
      <div className="card" style={{ padding: 14, display: 'grid', gap: 10 }}>
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <input
            className="form-input lg:max-w-md"
            placeholder="Tìm theo mã đơn / SĐT / tên khách hàng..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <AdminSortControl
            options={ORDERS_SORT_OPTIONS}
            sortKey={sortKey}
            sortDir={sortDir}
            onChangeKey={setSortKey}
            onChangeDir={setSortDir}
          />
        </div>
        <div className="admin-status-strip">
          <button
            type="button"
            className={`btn btn-sm ${statusFilter === 'ALL' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setStatusFilter('ALL')}
          >
            Tất cả ({managedOrders.length})
          </button>
          {POST_CONFIRM_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              className={`btn btn-sm ${statusFilter === st ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setStatusFilter(st)}
            >
              {ORDER_STATUS_META[st].label} ({countByStatus(st)})
            </button>
          ))}
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="admin-bulk-bar">
          <strong>Đã chọn {selectedIds.length} đơn hàng</strong>
          <div className="admin-bulk-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => requestBulkStatus('dang_giao')}>
              Chuyển Đang giao
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelectedIds([])}>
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
                  checked={allFilteredSelected}
                  onChange={toggleAll}
                  aria-label="Chọn tất cả đơn hàng"
                />
              </th>
              <SortableTh
                label="Mã đơn"
                sortKey="code"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                style={{ width: 150 }}
              />
              <SortableTh
                label="Khách hàng"
                sortKey="customer"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
              />
              <SortableTh
                label="Ngày đặt"
                sortKey="date"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                className="admin-col-hide-lg"
                style={{ width: 156 }}
              />
              <SortableTh
                label="Trạng thái"
                sortKey="status"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                align="center"
                style={{ width: 142 }}
              />
              <SortableTh
                label="Tổng tiền"
                sortKey="total"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                align="right"
                style={{ width: 130 }}
              />
            </tr>
          </thead>
          <tbody>
            {filtered.map((o) => {
              return (
                <tr
                  key={o.ma_don_hang}
                  className="admin-clickable-row"
                  onClick={() => navigate(`/admin/don-hang/${o.ma_don_hang}`)}
                >
                  <td style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      className="admin-check"
                      checked={selectedIds.includes(o.ma_don_hang)}
                      onChange={() => toggleOne(o.ma_don_hang)}
                      aria-label={`Chọn đơn ${o.ma_tra_cuu}`}
                    />
                  </td>
                  <td>
                    <strong style={{ whiteSpace: 'nowrap' }}>{o.ma_tra_cuu}</strong>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ID #{o.ma_don_hang}</div>
                  </td>
                  <td>
                    <strong className="admin-clamp-2">{o.ten_nguoi_nhan}</strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{o.so_dien_thoai_nhan}</div>
                  </td>
                  <td className="admin-col-hide-lg" style={{ whiteSpace: 'nowrap', fontSize: '0.84rem' }}>{formatDateTime(o.ngay_dat)}</td>
                  <td style={{ textAlign: 'center' }}>
                    <AdminOrderStatusBadge status={o.trang_thai} />
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <strong>{formatVND(getOrderTotal(db, o))}</strong>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards for Admin Orders */}
      <div className="admin-mobile-cards">
        <div className="admin-mobile-select-bar">
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input type="checkbox" className="admin-check" checked={allFilteredSelected} onChange={toggleAll} />
            <span>Chọn tất cả ({filtered.length})</span>
          </label>
          {selectedIds.length > 0 && (
            <span style={{ color: 'var(--brand-primary)' }}>Đã chọn: {selectedIds.length}</span>
          )}
        </div>

        {filtered.map((o) => {
          const isSelected = selectedIds.includes(o.ma_don_hang);
          return (
            <div
              key={o.ma_don_hang}
              className="card admin-clickable-row"
              onClick={() => navigate(`/admin/don-hang/${o.ma_don_hang}`)}
              style={{
                padding: 14,
                display: 'grid',
                gap: 8,
                borderColor: isSelected ? 'var(--brand-primary)' : undefined,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <label
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    type="checkbox"
                    className="admin-check"
                    checked={isSelected}
                    onChange={() => toggleOne(o.ma_don_hang)}
                  />
                  <strong>{o.ma_tra_cuu}</strong>
                </label>
                <AdminOrderStatusBadge status={o.trang_thai} />
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                <strong style={{ color: 'var(--text-main)' }}>{o.ten_nguoi_nhan}</strong> · {o.so_dien_thoai_nhan}
                <div>{formatDateTime(o.ngay_dat)}</div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, borderTop: '1px solid var(--border)', fontSize: '0.88rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Tổng tiền</span>
                <strong style={{ color: 'var(--brand-primary)' }}>{formatVND(getOrderTotal(db, o))}</strong>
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

export const AdminOrderDetailPage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const { db, updateOrderStatus } = useStore();
  const order = db.don_hang.find(
    (d) => String(d.ma_don_hang) === orderId || d.ma_tra_cuu === orderId
  );
  const nextStatuses = order?.trang_thai_tiep_theo ?? [];
  const [selectedStatus, setSelectedStatus] = useState<TrangThaiDonHang>(nextStatuses[0] ?? 'da_xac_nhan');
  const [received, setReceived] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failReason, setFailReason] = useState(order?.ly_do_giao_that_bai ?? '');
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    if (order) {
      setSelectedStatus(order.trang_thai_tiep_theo[0] ?? order.trang_thai);
      setReceived(false);
      setFailReason('');
    }
  }, [order?.ma_don_hang, order?.trang_thai, order?.ly_do_giao_that_bai]);

  if (!order) {
    return (
      <div className="card" style={{ padding: 24 }}>
        <h3>Không tìm thấy đơn hàng #{orderId}</h3>
        <Link to="/admin/don-hang" className="btn btn-outline btn-sm">
          ← Quay lại danh sách
        </Link>
      </div>
    );
  }

  const items = getOrderItems(db, order.ma_don_hang);

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div className="admin-page-head-left">
          <Link
            to={order.trang_thai === 'cho_xac_nhan' ? '/admin/xac-nhan-don' : '/admin/don-hang'}
            className="btn btn-outline btn-sm"
          >
            ← QUAY LẠI
          </Link>
          <h1>Đơn hàng #{order.ma_tra_cuu}</h1>
          <AdminOrderStatusBadge status={order.trang_thai} />
        </div>

        <div className="admin-page-actions">
          {order.trang_thai === 'cho_xac_nhan' && (
            <>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setSelectedStatus('da_xac_nhan');
                  updateOrderStatus(order.ma_don_hang, 'da_xac_nhan');
                }}
              >
                XÁC NHẬN ĐƠN
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => setConfirmCancel(true)}
              >
                HỦY ĐƠN
              </button>
            </>
          )}
        </div>
      </div>

      {/* 2-Column Layout */}
      <div className="admin-detail-grid">
        <div className="admin-detail-main">
          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Tiến trình đơn hàng</h3>
            {order.trang_thai === 'da_huy' ? (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#991b1b',
                  fontSize: '0.86rem',
                  fontWeight: 600,
                }}
              >
                {order.hoan_kho_luc ? 'Đơn đã hủy, hoàn kho lúc ' + formatDateTime(order.hoan_kho_luc) : 'Đã hủy trước khi xác nhận. Tồn kho không thay đổi.'}
              </div>
            ) : order.trang_thai === 'da_hoan_hang' ? (
              <p>Đã nhận hàng và hoàn kho lúc {formatDateTime(order.hoan_kho_luc!)}.</p>
            ) : order.trang_thai === 'giao_that_bai' ? (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: '#fff7ed',
                  border: '1px solid #fed7aa',
                  color: '#c2410c',
                  fontSize: '0.86rem',
                  fontWeight: 600,
                  display: 'grid',
                  gap: 4,
                }}
              >
                <span>
                  Giao thất bại lúc {formatDateTime(order.giao_that_bai_luc)}. Chờ giao lại hoặc nhận hàng hoàn. Chưa cộng tồn kho.
                </span>
                {order.ly_do_giao_that_bai && (
                  <span style={{ fontWeight: 500 }}>Lý do: {order.ly_do_giao_that_bai}</span>
                )}
              </div>
            ) : (
              (() => {
                const steps: { key: TrangThaiDonHang; label: string; sub: string }[] = [
                  { key: 'cho_xac_nhan', label: 'Chờ xác nhận', sub: 'Tiếp nhận đơn' },
                  { key: 'da_xac_nhan', label: 'Đã xác nhận', sub: 'Chuẩn bị hàng' },
                  { key: 'dang_giao', label: 'Đang giao', sub: 'Đơn vị vận chuyển' },
                  { key: 'hoan_tat', label: 'Hoàn tất', sub: 'Đã giao & thu COD' },
                ];
                const currentIdx = steps.findIndex((s) => s.key === order.trang_thai);
                return (
                  <div className="admin-order-steps">
                    {steps.map((st, idx) => {
                      const cls =
                        idx < currentIdx
                          ? 'admin-order-step is-done'
                          : idx === currentIdx
                            ? 'admin-order-step is-current'
                            : 'admin-order-step';
                      return (
                        <div key={st.key} className={cls}>
                          <span>Bước {idx + 1}</span>
                          <strong>{st.label}</strong>
                          <span style={{ opacity: 0.82 }}>{st.sub}</span>
                        </div>
                      );
                    })}
                  </div>
                );
              })()
            )}
          </div>

          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>
              Danh sách sản phẩm trong đơn ({items.length})
            </h3>
            <div className="table-wrap admin-desktop-table">
              <table className="data-table admin-table">
                <thead>
                  <tr>
                    <th>Sản phẩm &amp; Quy cách</th>
                    <th>SKU</th>
                    <th style={{ textAlign: 'right' }}>Đơn giá</th>
                    <th style={{ textAlign: 'center' }}>SL</th>
                    <th style={{ textAlign: 'right' }}>Thành tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it) => {
                    const qc = db.quy_cach.find((q) => q.ma_quy_cach === it.ma_quy_cach);
                    return (
                      <tr key={`${it.ma_don_hang}-${it.ma_quy_cach}`}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <img
                              src={getVariantPrimaryImage(db, it.ma_quy_cach)}
                              alt={it.ten_san_pham_luc_dat}
                              onError={handleImageError}
                              style={{ width: 38, height: 38, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
                            />
                            <div>
                              <strong>{it.ten_san_pham_luc_dat}</strong>
                              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                                Quy cách: {it.ten_quy_cach_luc_dat}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <code>{qc?.sku ?? `QC#${it.ma_quy_cach}`}</code>
                        </td>
                        <td style={{ textAlign: 'right' }}>{formatVND(it.don_gia_luc_dat)}</td>
                        <td style={{ textAlign: 'center' }}>{it.so_luong}</td>
                        <td style={{ textAlign: 'right' }}>
                          <strong>{formatVND(it.don_gia_luc_dat * it.so_luong)}</strong>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="admin-mobile-cards">
              {items.map((it) => (
                <div
                  key={`${it.ma_don_hang}-${it.ma_quy_cach}`}
                  style={{
                    display: 'flex',
                    gap: 10,
                    alignItems: 'center',
                    paddingBottom: 10,
                    borderBottom: '1px solid var(--border)',
                  }}
                >
                  <img
                    src={getVariantPrimaryImage(db, it.ma_quy_cach)}
                    alt={it.ten_san_pham_luc_dat}
                    onError={handleImageError}
                    style={{ width: 46, height: 46, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong style={{ display: 'block', fontSize: '0.86rem', lineHeight: 1.3 }}>
                      {it.ten_san_pham_luc_dat}
                    </strong>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {it.ten_quy_cach_luc_dat}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {formatVND(it.don_gia_luc_dat)} × {it.so_luong}
                    </div>
                  </div>
                  <strong style={{ fontSize: '0.88rem', whiteSpace: 'nowrap' }}>
                    {formatVND(it.don_gia_luc_dat * it.so_luong)}
                  </strong>
                </div>
              ))}
            </div>

            <div className="admin-order-summary-totals">
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Tạm tính</span>
                <strong>{formatVND(getOrderSubtotal(db, order.ma_don_hang))}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Phí vận chuyển</span>
                <strong>{formatVND(order.phi_giao_hang)}</strong>
              </div>
              {order.vouchers?.map((v) => (
                <div key={v.ma_voucher} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, color: '#047857' }}>
                  <span>{getVoucherLabel(v)}</span>
                  <strong style={{ whiteSpace: 'nowrap' }}>−{formatVND(v.so_tien_giam)}</strong>
                </div>
              ))}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.08rem', paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                <strong>Tổng cộng</strong>
                <strong style={{ color: '#006837' }}>{formatVND(getOrderTotal(db, order))}</strong>
              </div>
            </div>
          </div>

          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Thông tin người nhận &amp; Giao hàng</h3>
            <div className="admin-kv-list">
              <div className="admin-kv-row">
                <span className="admin-kv-label">Người nhận</span>
                <span className="admin-kv-value">{order.ten_nguoi_nhan}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Số điện thoại</span>
                <span className="admin-kv-value"><code>{order.so_dien_thoai_nhan}</code></span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Ngày đặt hàng</span>
                <span className="admin-kv-value">{formatDateTime(order.ngay_dat)}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Địa chỉ giao hàng</span>
                <span className="admin-kv-value">{order.dia_chi_giao}</span>
              </div>
            </div>
            <div style={{ padding: 10, borderRadius: 8, border: '1px dashed var(--border)', background: '#fafafa', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
              <strong style={{ color: 'var(--text-main)' }}>Ghi chú khách:</strong> {order.ghi_chu || 'Không có ghi chú'}
            </div>
          </div>
        </div>

        <div className="admin-sticky-col">
          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Cập nhật trạng thái đơn</h3>
            {order.trang_thai === 'cho_xac_nhan' ? (
              <div style={{ display: 'grid', gap: 10 }}>
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Đơn hàng đang ở trạng thái <strong>Chờ xác nhận</strong>. Vui lòng xác nhận để chuyển sang quy trình giao hàng hoặc hủy đơn.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  onClick={() => {
                    setSelectedStatus('da_xac_nhan');
                    updateOrderStatus(order.ma_don_hang, 'da_xac_nhan');
                  }}
                >
                  XÁC NHẬN ĐƠN
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ width: '100%' }}
                  onClick={() => setConfirmCancel(true)}
                >
                  HỦY ĐƠN HÀNG
                </button>
              </div>
            ) : nextStatuses.length === 0 ? (
              <p className="text-sm text-stone-600">
                Đơn đã kết thúc. Không thể thay đổi trạng thái.
              </p>
            ) : (
              <>
                <select
                  className="form-select"
                  value={selectedStatus}
                  onChange={(e) => {
                    setSelectedStatus(e.target.value as TrangThaiDonHang);
                    setReceived(false);
                  }}
                >
                  {nextStatuses.map((st) => (
                    <option key={st} value={st}>
                      {ORDER_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
                {selectedStatus === 'giao_that_bai' && (
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Lý do giao thất bại</label>
                    <input
                      className="form-input"
                      placeholder="VD: Khách không nghe máy / Sai địa chỉ..."
                      value={failReason}
                      onChange={(e) => setFailReason(e.target.value)}
                    />
                  </div>
                )}
                {selectedStatus === 'da_hoan_hang' && (
                  <label className="flex items-start gap-2 py-3 text-sm">
                    <input type="checkbox" checked={received} onChange={e => setReceived(e.target.checked)} />
                    Đã nhận đủ hàng và kiểm tra hàng còn bán được.
                  </label>
                )}
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  disabled={saving || !nextStatuses.includes(selectedStatus) ||
                    (selectedStatus === 'da_hoan_hang' && !received) ||
                    (selectedStatus === 'giao_that_bai' && !failReason.trim())}
                  onClick={async () => {
                    setSaving(true);
                    const result = await updateOrderStatus(order.ma_don_hang, selectedStatus, failReason, received);
                    setSaving(false);
                    if (result.ok) setReceived(false);
                  }}
                >
                  LƯU TRẠNG THÁI
                </button>
              </>
            )}
          </div>

          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Thanh toán &amp; Đối soát</h3>
            <div className="admin-kv-list">
              <div className="admin-kv-row">
                <span className="admin-kv-label">Mã tra cứu</span>
                <span className="admin-kv-value"><code>{order.ma_tra_cuu}</code></span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Tổng giá trị đơn</span>
                <span className="admin-kv-value" style={{ color: '#006837' }}>
                  {formatVND(getOrderTotal(db, order))}
                </span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Thu COD lúc</span>
                <span className="admin-kv-value">{formatDateTime(order.thu_cod_luc)}</span>
              </div>
              {order.giao_that_bai_luc && (
                <div className="admin-kv-row">
                  <span className="admin-kv-label">Giao thất bại lúc</span>
                  <span className="admin-kv-value">{formatDateTime(order.giao_that_bai_luc)}</span>
                </div>
              )}
              {order.ly_do_giao_that_bai && (
                <div className="admin-kv-row">
                  <span className="admin-kv-label">Lý do thất bại</span>
                  <span className="admin-kv-value">{order.ly_do_giao_that_bai}</span>
                </div>
              )}
              {order.hoan_kho_luc && (
                <div className="admin-kv-row">
                  <span className="admin-kv-label">Hoàn kho lúc</span>
                  <span className="admin-kv-value">{formatDateTime(order.hoan_kho_luc)}</span>
                </div>
              )}
            </div>
            {order.ma_khach_hang && (
              <div>
                <Link to={`/admin/khach-hang/${order.ma_khach_hang}`} className="btn btn-outline btn-sm" style={{ width: '100%' }}>
                  Xem hồ sơ khách #{order.ma_khach_hang}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
      <ConfirmDialog
        open={confirmCancel}
        title="Hủy đơn hàng?"
        description={
          <>
            Bạn có chắc chắn muốn hủy đơn hàng <strong>#{order.ma_tra_cuu}</strong> không? Đơn đang chờ xác nhận nên tồn kho sẽ giữ nguyên.
          </>
        }
        confirmLabel="Hủy đơn hàng"
        variant="danger"
        onConfirm={() => {
          setSelectedStatus('da_huy');
          updateOrderStatus(order.ma_don_hang, 'da_huy');
          setConfirmCancel(false);
        }}
        onCancel={() => setConfirmCancel(false)}
      />
    </div>
  );
};

type CustomerSortKey = 'id' | 'name' | 'phone' | 'verified' | 'email';

const CUSTOMER_SORT_OPTIONS: SortColumnOption<CustomerSortKey>[] = [
  { key: 'id', label: 'Mã KH', type: 'number' },
  { key: 'name', label: 'Họ tên', type: 'text' },
  { key: 'phone', label: 'Số điện thoại', type: 'text' },
  { key: 'verified', label: 'Xác minh OTP', type: 'date' },
  { key: 'email', label: 'Email', type: 'text' },
];

export const AdminCustomersPage: React.FC = () => {
  const { db } = useStore();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<CustomerSortKey>('id');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = !q
      ? db.khach_hang
      : db.khach_hang.filter((k) =>
          `${k.ma_khach_hang} ${k.ho_ten ?? ''} ${k.so_dien_thoai} ${k.email ?? ''} ${k.dia_chi ?? ''}`
            .toLowerCase()
            .includes(q)
        );
    return list.slice().sort((a, b) => {
      if (sortKey === 'name') return compareValues(a.ho_ten ?? '', b.ho_ten ?? '', sortDir);
      if (sortKey === 'phone') return compareValues(a.so_dien_thoai, b.so_dien_thoai, sortDir);
      if (sortKey === 'verified') {
        return compareValues(a.xac_minh_so_dien_thoai_luc ?? '', b.xac_minh_so_dien_thoai_luc ?? '', sortDir);
      }
      if (sortKey === 'email') return compareValues(a.email ?? '', b.email ?? '', sortDir);
      return compareValues(a.ma_khach_hang, b.ma_khach_hang, sortDir);
    });
  }, [db.khach_hang, search, sortKey, sortDir]);

  const handleSortCol = (key: CustomerSortKey) => {
    const next = toggleSortState(sortKey, sortDir, key);
    setSortKey(next.key);
    setSortDir(next.dir);
  };

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Quản lý khách hàng ({filteredCustomers.length}/{db.khach_hang.length})</h1>
          <p className="admin-page-subtitle">Nhấn vào một khách hàng để xem hồ sơ chi tiết và lịch sử đơn hàng</p>
        </div>
      </div>

      <div className="card" style={{ padding: 14 }}>
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <input
            className="form-input lg:max-w-md"
            placeholder="Tìm theo tên, SĐT, email hoặc địa chỉ khách hàng..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <AdminSortControl
            options={CUSTOMER_SORT_OPTIONS}
            sortKey={sortKey}
            sortDir={sortDir}
            onChangeKey={setSortKey}
            onChangeDir={setSortDir}
          />
        </div>
      </div>

      <div className="card table-wrap admin-desktop-table">
        <table className="data-table admin-table">
          <thead>
            <tr>
              <SortableTh
                label="Mã KH"
                sortKey="id"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                style={{ width: 92 }}
              />
              <SortableTh
                label="Họ tên"
                sortKey="name"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                style={{ width: 175 }}
              />
              <SortableTh
                label="Số điện thoại"
                sortKey="phone"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                style={{ width: 136 }}
              />
              <SortableTh
                label="Xác minh OTP lúc"
                sortKey="verified"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                className="admin-col-hide-lg"
                style={{ width: 160 }}
              />
              <SortableTh
                label="Email"
                sortKey="email"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                className="admin-col-hide-lg"
                style={{ width: 185 }}
              />
              <th>Địa chỉ</th>
            </tr>
          </thead>
          <tbody>
            {filteredCustomers.map((k) => (
              <tr
                key={k.ma_khach_hang}
                className="admin-clickable-row"
                onClick={() => navigate(`/admin/khach-hang/${k.ma_khach_hang}`)}
              >
                <td><strong>#{k.ma_khach_hang}</strong></td>
                <td><strong className="admin-clamp-2">{k.ho_ten || '—'}</strong></td>
                <td style={{ whiteSpace: 'nowrap' }}><code>{k.so_dien_thoai}</code></td>
                <td className="admin-col-hide-lg" style={{ whiteSpace: 'nowrap', fontSize: '0.84rem' }}>{formatDateTime(k.xac_minh_so_dien_thoai_luc)}</td>
                <td className="admin-col-hide-lg" style={{ fontSize: '0.84rem', wordBreak: 'break-word' }}>{k.email || '—'}</td>
                <td style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  <div className="admin-clamp-2">{k.dia_chi || '—'}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards for Customers */}
      <div className="admin-mobile-cards">
        {filteredCustomers.map((k) => (
          <div
            key={k.ma_khach_hang}
            className="card admin-clickable-row"
            onClick={() => navigate(`/admin/khach-hang/${k.ma_khach_hang}`)}
            style={{ padding: 14, display: 'grid', gap: 6, fontSize: '0.84rem' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: '0.92rem' }}>{k.ho_ten || 'Khách hàng'}</strong>
              <span className="badge badge-green">#{k.ma_khach_hang}</span>
            </div>
            <div>SĐT: <code>{k.so_dien_thoai}</code></div>
            {k.email && <div style={{ color: 'var(--text-muted)' }}>Email: {k.email}</div>}
            {k.dia_chi && <div style={{ color: 'var(--text-muted)' }} className="admin-clamp-2">Địa chỉ: {k.dia_chi}</div>}
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', paddingTop: 6, borderTop: '1px solid var(--border)' }}>
              Xác minh OTP: {formatDateTime(k.xac_minh_so_dien_thoai_luc)}
            </div>
          </div>
        ))}
      </div>

      <div className="card" style={{ padding: 16, display: 'grid', gap: 12 }}>
        <h3 style={{ margin: 0 }}>Lịch sử xác thực OTP ({db.xac_thuc_otp.length})</h3>
        <div className="table-wrap admin-desktop-table">
          <table className="data-table admin-table">
            <thead>
              <tr>
                <th>SĐT</th>
                <th>Mã yêu cầu</th>
                <th>Tạo lúc (Unix)</th>
                <th>Hết hạn lúc</th>
                <th style={{ textAlign: 'center' }}>Số lần thử</th>
                <th>Đã dùng lúc</th>
              </tr>
            </thead>
            <tbody>
              {db.xac_thuc_otp.map((otp) => (
                <tr key={otp.so_dien_thoai}>
                  <td style={{ whiteSpace: 'nowrap' }}><code>{otp.so_dien_thoai}</code></td>
                  <td><code>{otp.ma_yeu_cau}</code></td>
                  <td>{otp.tao_luc}</td>
                  <td>{otp.het_han_luc}</td>
                  <td style={{ textAlign: 'center' }}>{otp.so_lan_thu}</td>
                  <td>{otp.da_dung_luc ?? 'Chưa dùng'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="admin-mobile-cards">
          {db.xac_thuc_otp.map((otp) => (
            <div
              key={otp.so_dien_thoai}
              style={{
                padding: 12,
                borderRadius: 10,
                border: '1px solid var(--border)',
                display: 'grid',
                gap: 4,
                fontSize: '0.8rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <code>{otp.so_dien_thoai}</code>
                <span className="badge" style={{ background: '#f1f5f9', color: '#334155' }}>
                  Thử: {otp.so_lan_thu}
                </span>
              </div>
              <div style={{ color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                Mã YC: <code>{otp.ma_yeu_cau}</code>
              </div>
              <div style={{ color: 'var(--text-muted)' }}>
                Đã dùng: {otp.da_dung_luc ?? 'Chưa dùng'}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AdminCustomerDetailPage: React.FC = () => {
  const { customerId } = useParams<{ customerId: string }>();
  const navigate = useNavigate();
  const { db } = useStore();

  const customer = db.khach_hang.find((k) => String(k.ma_khach_hang) === customerId);

  if (!customer) {
    return (
      <div className="card" style={{ padding: 24, display: 'grid', gap: 12 }}>
        <h3 style={{ margin: 0 }}>Không tìm thấy khách hàng #{customerId}</h3>
        <div>
          <Link to="/admin/khach-hang" className="btn btn-outline btn-sm">
            ← Quay lại danh sách khách hàng
          </Link>
        </div>
      </div>
    );
  }

  const orders = db.don_hang.filter(
    (o) => o.ma_khach_hang === customer.ma_khach_hang
  );
  const totalSpent = orders
    .filter((o) => o.trang_thai === 'hoan_tat' && o.thu_cod_luc)
    .reduce((sum, o) => sum + getOrderTotal(db, o), 0);
  const otpRecord = db.xac_thuc_otp.find((x) => x.so_dien_thoai === customer.so_dien_thoai);
  const customerReviews = db.danh_gia_san_pham.filter(
    (r) => r.ma_khach_hang === customer.ma_khach_hang
  );

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div className="admin-page-head-left">
          <Link to="/admin/khach-hang" className="btn btn-outline btn-sm">
            ← QUAY LẠI
          </Link>
          <h1>{customer.ho_ten || 'Khách hàng'}</h1>
          <span className="badge badge-green">KH #{customer.ma_khach_hang}</span>
        </div>
      </div>

      <div className="kpi-grid" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <span>Số điện thoại</span>
          <strong style={{ fontSize: '1.15rem' }}>{customer.so_dien_thoai}</strong>
        </div>
        <div className="kpi-card">
          <span>Tổng đơn hàng</span>
          <strong>{orders.length}</strong>
        </div>
        <div className="kpi-card">
          <span>Tổng chi tiêu</span>
          <strong style={{ fontSize: '1.15rem' }}>{formatVND(totalSpent)}</strong>
        </div>
        <div className="kpi-card">
          <span>Xác minh OTP</span>
          <strong style={{ fontSize: '0.95rem' }}>{formatDateTime(customer.xac_minh_so_dien_thoai_luc)}</strong>
        </div>
      </div>

      <div className="admin-detail-grid">
        <div className="admin-detail-main">
          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Đơn hàng của khách ({orders.length})</h3>
            {orders.length === 0 ? (
              <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                Khách hàng này chưa có đơn hàng nào.
              </div>
            ) : (
              <>
                <div className="table-wrap admin-desktop-table">
                  <table className="data-table admin-table">
                    <thead>
                      <tr>
                        <th>Mã đơn</th>
                        <th>Ngày đặt</th>
                        <th style={{ textAlign: 'center' }}>Trạng thái</th>
                        <th style={{ textAlign: 'right' }}>Tổng tiền</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((o) => (
                        <tr
                          key={o.ma_don_hang}
                          className="admin-clickable-row"
                          onClick={() => navigate(`/admin/don-hang/${o.ma_don_hang}`)}
                        >
                          <td><strong>{o.ma_tra_cuu}</strong></td>
                          <td style={{ whiteSpace: 'nowrap', fontSize: '0.84rem' }}>{formatDateTime(o.ngay_dat)}</td>
                          <td style={{ textAlign: 'center' }}>
                            <AdminOrderStatusBadge status={o.trang_thai} />
                          </td>
                          <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <strong>{formatVND(getOrderTotal(db, o))}</strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="admin-mobile-cards">
                  {orders.map((o) => (
                    <div
                      key={o.ma_don_hang}
                      className="card admin-clickable-row"
                      onClick={() => navigate(`/admin/don-hang/${o.ma_don_hang}`)}
                      style={{ padding: 12, display: 'grid', gap: 6, fontSize: '0.84rem' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong>{o.ma_tra_cuu}</strong>
                        <AdminOrderStatusBadge status={o.trang_thai} />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
                        <span>{formatDateTime(o.ngay_dat)}</span>
                        <strong style={{ color: 'var(--brand-primary)' }}>{formatVND(getOrderTotal(db, o))}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>
              Đánh giá sản phẩm của khách ({customerReviews.length})
            </h3>
            {customerReviews.length === 0 ? (
              <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                Khách hàng này chưa gửi đánh giá sản phẩm nào.
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {customerReviews.map((rv) => {
                  const sp = db.san_pham.find((p) => p.ma_san_pham === rv.ma_san_pham);
                  return (
                    <div
                      key={rv.ma_danh_gia}
                      className="card admin-clickable-row"
                      onClick={() => sp && navigate(`/admin/quan-ly-san-pham/${sp.ma_san_pham}`)}
                      style={{ padding: 12, display: 'grid', gap: 6 }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '0.88rem' }}>
                          {sp ? sp.ten_san_pham : `Sản phẩm #${rv.ma_san_pham}`}
                        </strong>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: '#d97706', fontSize: '0.82rem', fontWeight: 700 }}>
                          {Array.from({ length: rv.so_sao }).map((_, i) => (
                            <Star key={i} size={13} fill="#f59e0b" color="#f59e0b" />
                          ))}
                          <span style={{ marginLeft: 4 }}>{rv.so_sao}/5</span>
                        </span>
                      </div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-body)', lineHeight: 1.45 }}>
                        {rv.binh_luan}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {formatDateTime(rv.ngay_tao)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="admin-sticky-col">
          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Thông tin hồ sơ</h3>
            <div className="admin-kv-list">
              <div className="admin-kv-row">
                <span className="admin-kv-label">Họ tên</span>
                <span className="admin-kv-value">{customer.ho_ten || '—'}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Số điện thoại</span>
                <span className="admin-kv-value"><code>{customer.so_dien_thoai}</code></span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Email</span>
                <span className="admin-kv-value">{customer.email || '—'}</span>
              </div>
              <div className="admin-kv-row">
                <span className="admin-kv-label">Địa chỉ</span>
                <span className="admin-kv-value">{customer.dia_chi || '—'}</span>
              </div>
            </div>
          </div>

          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Bản ghi OTP gần nhất</h3>
            {otpRecord ? (
              <div className="admin-kv-list">
                <div className="admin-kv-row">
                  <span className="admin-kv-label">Mã yêu cầu</span>
                  <span className="admin-kv-value"><code>{otpRecord.ma_yeu_cau}</code></span>
                </div>
                <div className="admin-kv-row">
                  <span className="admin-kv-label">Số lần thử</span>
                  <span className="admin-kv-value">{otpRecord.so_lan_thu}</span>
                </div>
                <div className="admin-kv-row">
                  <span className="admin-kv-label">Tạo lúc (Unix)</span>
                  <span className="admin-kv-value">{otpRecord.tao_luc}</span>
                </div>
                <div className="admin-kv-row">
                  <span className="admin-kv-label">Đã dùng lúc</span>
                  <span className="admin-kv-value">{otpRecord.da_dung_luc ?? 'Chưa dùng'}</span>
                </div>
              </div>
            ) : (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>Không có bản ghi OTP hiện hành.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

type AdminAccountSortKey = 'id' | 'username' | 'status' | 'created';

const ADMIN_ACCOUNT_SORT_OPTIONS: SortColumnOption<AdminAccountSortKey>[] = [
  { key: 'id', label: 'Mã QTV', type: 'number' },
  { key: 'username', label: 'Tên đăng nhập', type: 'text' },
  { key: 'status', label: 'Trạng thái', type: 'text' },
  { key: 'created', label: 'Ngày tạo', type: 'date' },
];

export const AdminAccountsPage: React.FC = () => {
  const { db } = useStore();
  const navigate = useNavigate();
  const [sortKey, setSortKey] = useState<AdminAccountSortKey>('id');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');

  const sortedAdmins = useMemo(() => {
    return db.quan_tri_vien.slice().sort((a, b) => {
      if (sortKey === 'username') return compareValues(a.ten_dang_nhap, b.ten_dang_nhap, sortDir);
      if (sortKey === 'status') {
        return compareValues(
          a.dang_hoat_dong === 1 ? 'Đang hoạt động' : 'Đã khóa',
          b.dang_hoat_dong === 1 ? 'Đang hoạt động' : 'Đã khóa',
          sortDir
        );
      }
      if (sortKey === 'created') return compareValues(a.ngay_tao, b.ngay_tao, sortDir);
      return compareValues(a.ma_quan_tri_vien, b.ma_quan_tri_vien, sortDir);
    });
  }, [db.quan_tri_vien, sortKey, sortDir]);

  const handleSortCol = (key: AdminAccountSortKey) => {
    const next = toggleSortState(sortKey, sortDir, key);
    setSortKey(next.key);
    setSortDir(next.dir);
  };

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Quản lý quản trị viên ({db.quan_tri_vien.length})</h1>
          <p className="admin-page-subtitle">Nhấn vào một dòng để xem thông tin tài khoản hoặc thêm quản trị viên mới</p>
        </div>
        <div className="admin-page-actions">
          <AdminSortControl
            options={ADMIN_ACCOUNT_SORT_OPTIONS}
            sortKey={sortKey}
            sortDir={sortDir}
            onChangeKey={setSortKey}
            onChangeDir={setSortDir}
          />
          <Link to="/admin/quan-tri-vien/them" className="btn btn-primary btn-sm">
            <Plus size={15} /> THÊM QUẢN TRỊ VIÊN
          </Link>
        </div>
      </div>

      <div className="card table-wrap admin-desktop-table">
        <table className="data-table admin-table">
          <thead>
            <tr>
              <SortableTh
                label="Mã QTV"
                sortKey="id"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                style={{ width: 96 }}
              />
              <SortableTh
                label="Tên đăng nhập"
                sortKey="username"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
              />
              <SortableTh
                label="Trạng thái"
                sortKey="status"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                align="center"
                style={{ width: 165 }}
              />
              <SortableTh
                label="Ngày tạo"
                sortKey="created"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSortCol}
                style={{ width: 185 }}
              />
            </tr>
          </thead>
          <tbody>
            {sortedAdmins.map((q) => (
              <tr
                key={q.ma_quan_tri_vien}
                className="admin-clickable-row"
                onClick={() => navigate(`/admin/quan-tri-vien/${q.ma_quan_tri_vien}`)}
              >
                <td><strong>#{q.ma_quan_tri_vien}</strong></td>
                <td><strong>{q.ten_dang_nhap}</strong></td>
                <td style={{ textAlign: 'center' }}>
                  <AdminStatusBadge
                    label={q.dang_hoat_dong === 1 ? 'Đang hoạt động' : 'Đã khóa'}
                    tone={q.dang_hoat_dong === 1 ? 'success' : 'danger'}
                  />
                </td>
                <td style={{ whiteSpace: 'nowrap', fontSize: '0.84rem' }}>{formatDateTime(q.ngay_tao)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards for Admin Accounts */}
      <div className="admin-mobile-cards">
        {sortedAdmins.map((q) => (
          <div
            key={q.ma_quan_tri_vien}
            className="card admin-clickable-row"
            onClick={() => navigate(`/admin/quan-tri-vien/${q.ma_quan_tri_vien}`)}
            style={{ padding: 14, display: 'grid', gap: 6 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong>{q.ten_dang_nhap}</strong>
              <AdminStatusBadge
                label={q.dang_hoat_dong === 1 ? 'Đang hoạt động' : 'Đã khóa'}
                tone={q.dang_hoat_dong === 1 ? 'success' : 'danger'}
              />
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              #{q.ma_quan_tri_vien} · Tạo lúc: {formatDateTime(q.ngay_tao)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminAccountFormPage: React.FC = () => {
  const { adminId } = useParams<{ adminId: string }>();
  const navigate = useNavigate();
  const { db, currentAdmin, addAdminAccount, showToast } = useStore();
  const existing = adminId
    ? db.quan_tri_vien.find((q) => String(q.ma_quan_tri_vien) === adminId)
    : undefined;

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const activeCount = db.quan_tri_vien.filter((q) => q.dang_hoat_dong === 1).length;
  const adminModules = [
    'Tổng quan & Thống kê',
    'Quản lý sản phẩm',
    'Nhập hàng hóa',
    'Quản lý danh mục',
    'Quản lý banner',
    'Quản lý khuyến mãi',
    'Quản lý đơn hàng',
    'Quản lý khách hàng',
    'Quản lý quản trị viên',
  ];

  if (adminId) {
    if (!existing) {
      return (
        <div className="card" style={{ padding: 24, display: 'grid', gap: 12 }}>
          <h3 style={{ margin: 0 }}>Không tìm thấy quản trị viên #{adminId}</h3>
          <div>
            <Link to="/admin/quan-tri-vien" className="btn btn-outline btn-sm">
              ← Quay lại danh sách quản trị viên
            </Link>
          </div>
        </div>
      );
    }

    const otherAdmins = db.quan_tri_vien.filter(
      (q) => q.ma_quan_tri_vien !== existing.ma_quan_tri_vien
    );

    return (
      <div className="admin-page">
        <div className="admin-page-head">
          <div className="admin-page-head-left">
            <Link to="/admin/quan-tri-vien" className="btn btn-outline btn-sm">
              ← QUAY LẠI
            </Link>
            <div>
              <h1>Chi tiết quản trị viên #{existing.ma_quan_tri_vien}</h1>
              <p className="admin-page-subtitle">Tài khoản: {existing.ten_dang_nhap}</p>
            </div>
          </div>
          <div className="admin-page-actions">
            <Link to="/admin/quan-tri-vien/them" className="btn btn-primary btn-sm">
              <Plus size={14} /> Thêm quản trị viên
            </Link>
          </div>
        </div>

        <div className="admin-detail-grid">
          <div className="admin-detail-main">
            <div className="card admin-card-pad">
              <h3 style={{ margin: 0, fontSize: '1rem' }}>Thông tin tài khoản quản trị</h3>
              <div className="admin-kv-list">
                <div className="admin-kv-row">
                  <span className="admin-kv-label">Mã quản trị viên</span>
                  <span className="admin-kv-value">#{existing.ma_quan_tri_vien}</span>
                </div>
                <div className="admin-kv-row">
                  <span className="admin-kv-label">Tên đăng nhập</span>
                  <span className="admin-kv-value"><code>{existing.ten_dang_nhap}</code></span>
                </div>
                <div className="admin-kv-row">
                  <span className="admin-kv-label">Trạng thái</span>
                  <span className="admin-kv-value">
                    <AdminStatusBadge
                      label={existing.dang_hoat_dong === 1 ? 'Đang hoạt động' : 'Đã khóa'}
                      tone={existing.dang_hoat_dong === 1 ? 'success' : 'danger'}
                    />
                  </span>
                </div>
                <div className="admin-kv-row">
                  <span className="admin-kv-label">Ngày tạo tài khoản</span>
                  <span className="admin-kv-value">{formatDateTime(existing.ngay_tao)}</span>
                </div>
                <div className="admin-kv-row">
                  <span className="admin-kv-label">Phiên hiện tại</span>
                  <span className="admin-kv-value">
                    {currentAdmin?.ma_quan_tri_vien === existing.ma_quan_tri_vien
                      ? 'Đang đăng nhập trên thiết bị này'
                      : 'Tài khoản quản trị khác'}
                  </span>
                </div>
              </div>
            </div>

            <div className="card admin-card-pad">
              <h3 style={{ margin: 0, fontSize: '1rem' }}>Phân hệ quản trị được cấp quyền</h3>
              <div className="admin-perm-grid">
                {adminModules.map((mod) => (
                  <div key={mod} className="admin-perm-item">
                    <span className="admin-perm-dot" />
                    <span>{mod}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="admin-sticky-col">
            <div className="card admin-card-pad">
              <h3 style={{ margin: 0, fontSize: '1rem' }}>Tổng quan quản trị hệ thống</h3>
              <div className="admin-kv-list">
                <div className="admin-kv-row">
                  <span className="admin-kv-label">Tổng tài khoản QTV</span>
                  <span className="admin-kv-value">{db.quan_tri_vien.length}</span>
                </div>
                <div className="admin-kv-row">
                  <span className="admin-kv-label">Đang hoạt động</span>
                  <span className="admin-kv-value">{activeCount}</span>
                </div>
                <div className="admin-kv-row">
                  <span className="admin-kv-label">Đang đăng nhập</span>
                  <span className="admin-kv-value">{currentAdmin?.ten_dang_nhap || '—'}</span>
                </div>
              </div>
            </div>

            <div className="card admin-card-pad">
              <h3 style={{ margin: 0, fontSize: '1rem' }}>
                Tài khoản quản trị khác ({otherAdmins.length})
              </h3>
              {otherAdmins.length === 0 ? (
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Chưa có tài khoản quản trị nào khác.
                </div>
              ) : (
                <div className="admin-mini-list">
                  {otherAdmins.map((q) => (
                    <Link
                      key={q.ma_quan_tri_vien}
                      to={`/admin/quan-tri-vien/${q.ma_quan_tri_vien}`}
                      className="admin-mini-item"
                    >
                      <div>
                        <strong>{q.ten_dang_nhap}</strong>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                          Tạo ngày {formatDateTime(q.ngay_tao)}
                        </div>
                      </div>
                      <span className="badge badge-green">#{q.ma_quan_tri_vien}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await addAdminAccount(username, password);
    if (!res.ok && res.error) {
      showToast(res.error);
      return;
    }
    navigate('/admin/quan-tri-vien');
  };

  return (
    <form onSubmit={handleSubmit} className="admin-page">
      <div className="admin-page-head">
        <div className="admin-page-head-left">
          <Link to="/admin/quan-tri-vien" className="btn btn-outline btn-sm">
            ← QUAY LẠI
          </Link>
          <h1>Thêm quản trị viên mới</h1>
        </div>
        <div className="admin-page-actions">
          <button type="submit" className="btn btn-primary btn-sm">
            TẠO TÀI KHOẢN
          </button>
        </div>
      </div>

      <div className="admin-detail-grid">
        <div className="admin-detail-main">
          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Thông tin tài khoản mới</h3>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Tên đăng nhập *</label>
              <input
                className="form-input"
                required
                placeholder="Ví dụ: quan_tri_kho"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Mật khẩu *</label>
              <input
                type="password"
                className="form-input"
                required
                placeholder="Nhập mật khẩu đăng nhập"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Phân hệ mặc định sau khi tạo</h3>
            <div className="admin-perm-grid">
              {adminModules.map((mod) => (
                <div key={mod} className="admin-perm-item">
                  <span className="admin-perm-dot" />
                  <span>{mod}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="admin-sticky-col">
          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Lưu ý tạo tài khoản</h3>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
              Tên đăng nhập không được trùng với tài khoản đã tồn tại, viết liền không dấu. Tài khoản mới sẽ ở trạng thái hoạt động ngay sau khi tạo.
            </div>
          </div>

          <div className="card admin-card-pad">
            <h3 style={{ margin: 0, fontSize: '1rem' }}>
              Tài khoản hiện có ({db.quan_tri_vien.length})
            </h3>
            <div className="admin-mini-list">
              {db.quan_tri_vien.map((q) => (
                <Link
                  key={q.ma_quan_tri_vien}
                  to={`/admin/quan-tri-vien/${q.ma_quan_tri_vien}`}
                  className="admin-mini-item"
                >
                  <div>
                    <strong>{q.ten_dang_nhap}</strong>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {formatDateTime(q.ngay_tao)}
                    </div>
                  </div>
                  <span className="badge badge-green">#{q.ma_quan_tri_vien}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
