import React, { useEffect, useState } from 'react';
import { Ticket, X } from 'lucide-react';
import { api } from '../services/api';
import { formatVND } from '../utils/format';
import '../../css/CheckoutVouchers.css';

type Voucher = {
  ma_voucher: number; ma_ap_dung: string; ten_voucher: string; so_tien_giam: number;
  nhom_voucher: 'tien_hang' | 'van_chuyen'; ly_do: string | null; da_chon: boolean;
};
type Quote = {
  voucher: Voucher[]; voucher_ids: number[]; tam_tinh: number; phi_giao_hang: number;
  giam_tien_hang: number; giam_van_chuyen: number; tong_tien: number | null; hop_le: boolean;
  de_xuat: Partial<Record<Voucher['nhom_voucher'], { ma_voucher: number }>>;
};
const path = 'gio-hang/voucher';

type Line = { ma_quy_cach: number; so_luong: number };
const cartPath = 'gio-hang';
let syncQueue = Promise.resolve();

function loadQuote(cartKey: string) {
  // Serialize cart updates so two renders cannot add the same SKU twice.
  const result = syncQueue.then(async () => {
    const lines: Line[] = JSON.parse(cartKey);
    const { cart } = await api<{ cart: Line[] }>(cartPath);
    for (const item of cart) {
      if (!lines.some(line => line.ma_quy_cach === item.ma_quy_cach)) {
        await api(cartPath + '/' + item.ma_quy_cach, 'DELETE');
      }
    }
    for (const line of lines) {
      const existing = cart.find(item => item.ma_quy_cach === line.ma_quy_cach);
      if (!existing) await api(cartPath, 'POST', line);
      else if (existing.so_luong !== line.so_luong) {
        await api(cartPath + '/' + line.ma_quy_cach, 'PATCH', { so_luong: line.so_luong });
      }
    }
    return api<Quote>(cartPath + '/tinh-tien', 'POST');
  });
  syncQueue = result.then(() => undefined, () => undefined);
  return result;
}

export function useCheckoutVouchers(cartKey: string, subtotal: number) {
  const [quote, setQuote] = useState<Quote>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (cartKey === '[]') return;
    let alive = true;
    setBusy(true);
    setError('');
    setQuote(undefined);
    loadQuote(cartKey).then(result => { if (alive) setQuote(result); })
      .catch(e => { if (alive) setError(e.message); })
      .finally(() => { if (alive) setBusy(false); });
    return () => { alive = false; };
  }, [cartKey, version]);

  async function apply(value: string | number, remove = false) {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      const result = remove ? await api<Quote>(path + '/' + value, 'DELETE')
        : await api<Quote>(path, 'POST', typeof value === 'number' ? { ma_voucher: value } : { ma_ap_dung: value });
      setQuote(result);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally { setBusy(false); }
  }
  const mismatch = quote && quote.tam_tinh !== subtotal;
  const warning = mismatch ? 'Giỏ hàng hoặc giá đã thay đổi. Hãy tải lại trang để kiểm tra.'
    : quote && !quote.hop_le ? 'Vui lòng bỏ mã không còn áp dụng được.' : '';
  return { quote, busy, error, warning, apply, retry: () => setVersion(n => n + 1),
    blocked: busy || !!warning || !quote };
}

export function CheckoutVouchers({ state, submitting }: {
  state: ReturnType<typeof useCheckoutVouchers>; submitting: boolean;
}) {
  const { quote, busy, error, warning, apply, retry } = state;
  const [code, setCode] = useState('');
  const [open, setOpen] = useState(false);
  async function choose(value: string | number) {
    if (value && await apply(value)) { setCode(''); setOpen(false); }
  }
  const disabled = busy || submitting;
  return <section className="checkout-vouchers" aria-label="Voucher">
    <header><strong><Ticket size={17}/> Voucher</strong>
      <button type="button" disabled={disabled || !quote} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Thu gọn' : 'Chọn voucher'}
      </button>
    </header>
    <div className="voucher-entry">
      <input className="form-input" placeholder="Nhập mã voucher" aria-label="Mã voucher" autoComplete="off" maxLength={32}
        value={code} disabled={submitting} onChange={e => setCode(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter') { e.preventDefault(); if (quote && !disabled) choose(code.trim()); }
        }}/>
      <button type="button" className="btn btn-primary btn-sm" disabled={disabled || !quote || !code.trim()}
        onClick={() => choose(code.trim())}>Áp dụng</button>
    </div>
    {busy && <small role="status">Đang kiểm tra voucher…</small>}
    {(error || warning) && <div role="alert">{error || warning} {!quote && !busy &&
      <button type="button" onClick={retry}>Thử lại</button>}</div>}
    {quote?.voucher_ids.map(id => {
      const v = quote.voucher.find(row => row.ma_voucher === id);
      return <div key={id} className="voucher-picked">
        <span>{v?.ma_ap_dung ?? 'Mã đã tắt'} · {v?.ly_do || (v?.da_chon ? '−' + formatVND(v.so_tien_giam) : 'Không hợp lệ')}</span>
        <button type="button" disabled={disabled} aria-label={'Bỏ ' + (v?.ma_ap_dung ?? id)} onClick={() => apply(id, true)}><X size={16}/></button>
      </div>;
    })}
    {open && quote && <div className="voucher-list">
      {!quote.voucher.length ? <small>Hiện chưa có voucher.</small> : <small>Chọn tối đa 1 mã tiền hàng và 1 mã vận chuyển.</small>}
      {quote.voucher.map(v => <button type="button" key={v.ma_voucher} disabled={disabled || !!v.ly_do || v.da_chon}
        onClick={() => choose(v.ma_voucher)}>
        <strong>{v.ma_ap_dung} {quote.de_xuat[v.nhom_voucher]?.ma_voucher === v.ma_voucher && <em>Đề xuất</em>}</strong>
        <span>{v.ten_voucher} · {v.nhom_voucher === 'van_chuyen' ? 'Vận chuyển' : 'Tiền hàng'}</span>
        <small>{v.ly_do || (v.da_chon ? 'Đã chọn' : 'Giảm ' + formatVND(v.so_tien_giam))}</small>
      </button>)}
    </div>}
  </section>;
}
