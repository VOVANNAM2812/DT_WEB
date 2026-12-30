import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Star, Ticket, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useStore } from '../../context/StoreContext';
import { api } from '../../services/api';
import type { QuyCach } from '../../types';
import '../../../css/AdminMarketing.css';

const kinds = { phan_tram: 'Phần trăm', so_tien: 'Số tiền cố định', van_chuyen: 'Phí vận chuyển' };
type Kind = keyof typeof kinds;
type Voucher = {
  ma_voucher: number; ma_ap_dung: string; ten_voucher: string; loai_giam: Kind;
  gia_tri_giam: number; don_toi_thieu: number; giam_toi_da: number | null;
  gioi_han_su_dung: number | null; da_su_dung: number; hien_thi: number;
  ngay_bat_dau: string; ngay_ket_thuc: string;
};
type Featured = { ma_noi_bat: number; ma_quy_cach: number; thu_tu: number; hien_thi: number; quy_cach: QuyCach };
const money = (n: number) => n.toLocaleString('vi-VN') + ' đ';
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
const date = (s: string) => s.split('-').reverse().join('/');

function useList<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const { showToast, refresh } = useStore();
  const reload = () => setVersion(n => n + 1);
  useEffect(() => {
    let alive = true;
    setError('');
    setData(undefined);
    api<T>(path).then(value => { if (alive) setData(value); })
      .catch(e => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [path, version]);
  async function run(action: () => Promise<unknown>, message: string) {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      await action();
      if (path === featured) await refresh();
      showToast(message);
      reload();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally { setBusy(false); }
  }
  const feedback = error ? <div role="alert" className="mk-error">{error} {!data && <button onClick={reload}>Thử lại</button>}</div>
    : !data && <p role="status">Đang tải danh sách…</p>;
  return { data, busy, run, feedback, clear: () => setError('') };
}

function voucherState(v: Voucher) {
  if (!v.hien_thi) return 'Đã tắt';
  if (v.ngay_ket_thuc < today()) return 'Hết hạn';
  if (v.ngay_bat_dau > today()) return 'Sắp bắt đầu';
  if (v.gioi_han_su_dung && v.da_su_dung >= v.gioi_han_su_dung) return 'Hết lượt';
  return 'Đang áp dụng';
}

const vouchers = 'admin/voucher';
export function AdminVouchers() {
  const [page, setPage] = useState(1);
  const { data, busy, run, feedback, clear } = useList<{data: Voucher[]; last_page: number; total: number}>(vouchers + '?page=' + page);
  const [editing, setEditing] = useState<Voucher | null>();
  const [kind, setKind] = useState<Kind>('phan_tram');
  const open = (v: Voucher | null) => {
    clear();
    setKind(v?.loai_giam ?? 'phan_tram');
    setEditing(v);
    window.scrollTo(0, 0);
  };
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const body = Object.fromEntries(form);
    const payload = { ...body, hien_thi: Number(form.has('hien_thi')),
      giam_toi_da: kind === 'phan_tram' ? body.giam_toi_da || null : null,
      gioi_han_su_dung: body.gioi_han_su_dung || null };
    if (await run(() => editing ? api(vouchers + '/' + editing.ma_voucher, 'PATCH', payload)
      : api(vouchers, 'POST', payload), 'Đã lưu voucher')) {
      if (!editing) setPage(1);
      setEditing(undefined);
    }
  }
  return <div className="admin-page mk-page">
    <div className="admin-page-head">
      <div><h1>Quản lý voucher</h1><p className="admin-page-subtitle">Mỗi đơn có thể dùng một mã giảm tiền hàng và một mã vận chuyển.</p></div>
      {editing === undefined && <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => open(null)}><Plus size={16}/> Thêm voucher</button>}
    </div>
    {feedback}
    {editing !== undefined ? <form className="card admin-card-pad" onSubmit={submit}>
      <h3>{editing ? 'Chỉnh sửa voucher' : 'Thêm voucher'}</h3>
      <div className="mk-fields">
        <label>Mã voucher<input className="form-input" name="ma_ap_dung" required maxLength={32} pattern="[a-zA-Z0-9_\x2D]+" title="Chữ không dấu, số, gạch ngang hoặc gạch dưới" placeholder="VD: DTFOOD10" defaultValue={editing?.ma_ap_dung}/></label>
        <label>Tên voucher<input className="form-input" name="ten_voucher" required maxLength={150} defaultValue={editing?.ten_voucher}/></label>
        <label>Loại ưu đãi<select className="form-input" name="loai_giam" value={kind} onChange={e => setKind(e.target.value as Kind)}>
          {Object.entries(kinds).map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select></label>
        <label>Giá trị giảm ({kind === 'phan_tram' ? '%' : 'đ'})<input className="form-input" name="gia_tri_giam" type="number" required min={1} max={kind === 'phan_tram' ? 100 : 1000000000} defaultValue={editing?.gia_tri_giam}/></label>
        <label>Đơn tối thiểu (đ)<input className="form-input" name="don_toi_thieu" type="number" required min={0} max={1000000000} defaultValue={editing?.don_toi_thieu ?? 0}/></label>
        {kind === 'phan_tram' && <label>Giảm tối đa (đ)<input className="form-input" name="giam_toi_da" type="number" min={1} max={1000000000} placeholder="Không giới hạn" defaultValue={editing?.giam_toi_da ?? ''}/></label>}
        <label>Giới hạn lượt sử dụng<input className="form-input" name="gioi_han_su_dung" type="number" min={editing?.da_su_dung || 1} max={4294967295} placeholder="Không giới hạn" defaultValue={editing?.gioi_han_su_dung ?? ''}/></label>
        <label>Ngày bắt đầu<input className="form-input" type="date" name="ngay_bat_dau" required defaultValue={editing?.ngay_bat_dau ?? today()}/></label>
        <label>Ngày kết thúc<input className="form-input" type="date" name="ngay_ket_thuc" required defaultValue={editing?.ngay_ket_thuc}/></label>
      </div>
      <label><input type="checkbox" name="hien_thi" defaultChecked={!editing || !!editing.hien_thi}/> Hiển thị cho khách hàng</label>
      <div className="mk-actions"><button disabled={busy} className="btn btn-primary">Lưu voucher</button>
        <button disabled={busy} type="button" className="btn btn-outline" onClick={() => { clear(); setEditing(undefined); }}>Hủy</button></div>
    </form> : data && <>
      {!data.total && <div className="card mk-empty"><Ticket size={32}/>Chưa có voucher. Chọn “Thêm voucher” để tạo mã đầu tiên.</div>}
      {data.data.map(v => <article className="card mk-row" key={v.ma_voucher}>
        <div className="mk-main"><strong>{v.ma_ap_dung}</strong><span>{v.ten_voucher}</span></div>
        <div><b>{v.loai_giam === 'phan_tram' ? v.gia_tri_giam + '%' : money(v.gia_tri_giam)} {v.loai_giam === 'van_chuyen' && 'phí giao hàng'}</b>
          <small>Đơn từ {money(v.don_toi_thieu)}{v.giam_toi_da ? ' · Tối đa ' + money(v.giam_toi_da) : ''}</small></div>
        <div>{date(v.ngay_bat_dau)} – {date(v.ngay_ket_thuc)}<small>Đã dùng {v.da_su_dung} / {v.gioi_han_su_dung ?? 'không giới hạn'}</small></div>
        <span className="mk-status" data-on={voucherState(v) === 'Đang áp dụng'}>{voucherState(v)}</span>
        <div className="mk-actions"><button disabled={busy} className="btn btn-outline btn-sm" onClick={() => open(v)}><Pencil size={14}/> Sửa</button>
          <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => run(() => api(vouchers + '/' + v.ma_voucher + '/trang-thai', 'PATCH', { hien_thi: !v.hien_thi }), 'Đã cập nhật voucher')}>{v.hien_thi ? 'Tắt' : 'Bật'}</button></div>
      </article>)}
      {data.last_page > 1 && <div className="mk-actions"><button disabled={busy || page === 1} className="btn btn-outline" onClick={() => setPage(page - 1)}>Trước</button>
        Trang {page} / {data.last_page}<button disabled={busy || page === data.last_page} className="btn btn-outline" onClick={() => setPage(page + 1)}>Sau</button></div>}
    </>}
  </div>;
}

const searchText = (value: string) => value.toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '');

const featured = 'admin/san-pham-noi-bat';
export function AdminFeatured() {
  const { db } = useStore();
  const { data, busy, run, feedback } = useList<Featured[]>(featured);
  const [remove, setRemove] = useState<Featured>();
  const products = new Map(db.san_pham.map(p => [p.ma_san_pham, p]));
  const name = (q: QuyCach) => [q.sku, products.get(q.ma_san_pham)?.ten_san_pham, q.ten_quy_cach].join(' · ');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<QuyCach>();
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const matches = (q: QuyCach, term: string) => searchText(name(q)).includes(searchText(term));
  const choices = db.quy_cach.filter(q => !data?.some(row => row.ma_quy_cach === q.ma_quy_cach) && matches(q, query));
  function choose(q: QuyCach) {
    setSelected(q);
    setQuery(name(q));
    setOpen(false);
  }
  const move = (row: Featured, neighbour: Featured, direction: 'len' | 'xuong') =>
    run(() => api(featured + '/' + row.ma_noi_bat + '/di-chuyen', 'PATCH', {
      huong: direction, ma_lien_ke: neighbour.ma_noi_bat,
    }), 'Đã lưu vị trí mới');
  const eligible = data?.filter(row => row.hien_thi && row.quy_cach.hien_thi && row.quy_cach.so_luong_ton > 0
    && products.get(row.quy_cach.ma_san_pham)?.hien_thi).slice(0, 8);
  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    if (!selected) return;
    if (await run(() => api(featured, 'POST', { ...body, ma_quy_cach: selected.ma_quy_cach, hien_thi: 1 }), 'Đã thêm sản phẩm nổi bật')) {
      setSelected(undefined);
      setQuery('');
      setCursor(0);
    }
  }
  const update = (row: Featured, body: { thu_tu?: number; hien_thi?: boolean }) =>
    run(() => api(featured + '/' + row.ma_noi_bat, 'PATCH', body), 'Đã cập nhật sản phẩm nổi bật');
  return <div className="admin-page mk-page">
    <div className="admin-page-head"><div><h1>Sản phẩm nổi bật</h1>
      <p className="admin-page-subtitle">Ưu tiên số thứ tự nhỏ hơn. Tối đa 8 quy cách đang bán và còn hàng được chọn để hiển thị.</p>
    </div></div>
    {feedback}
    {data && <>
      <form className="card mk-row" onSubmit={add}>
        <div className="mk-main mk-picker">
          <label htmlFor="featured-sku">Sản phẩm và quy cách</label>
          <input className="form-input" type="search" id="featured-sku" placeholder="Tìm theo mã SKU hoặc tên sản phẩm"
            autoComplete="off" role="combobox" aria-controls="sku-options" aria-expanded={open}
            aria-activedescendant={open && choices[cursor] ? 'sku-' + cursor : undefined}
            value={query} onFocus={e => { e.target.select(); setOpen(true); setCursor(0); }} onBlur={() => setOpen(false)}
            onChange={e => { setQuery(e.target.value); setSelected(undefined); setOpen(true); setCursor(0); }}
            onKeyDown={e => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === 'Escape') setOpen(false);
              if (open && e.key === 'Enter') {
                e.preventDefault();
                if (choices[cursor]) choose(choices[cursor]);
              }
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                setOpen(true);
                const i = Math.max(0, Math.min(choices.length - 1, cursor + (e.key === 'ArrowDown' ? 1 : -1)));
                setCursor(i);
                document.getElementById('sku-' + i)?.scrollIntoView({ block: 'nearest' });
              }
            }}/>
          {open && <div className="mk-options" id="sku-options" role="listbox" aria-label="Quy cách có thể thêm">
            {!choices.length && <div>Không có quy cách phù hợp để thêm.</div>}
            {choices.map((q, i) => <div key={q.ma_quy_cach} role="option" id={'sku-' + i} aria-selected={cursor === i}
              onMouseDown={e => e.preventDefault()} onClick={() => choose(q)}>{name(q)}</div>)}
          </div>}
        </div>
        <label>Thứ tự<input className="form-input mk-order" name="thu_tu" type="number" min={0} max={4294967295} required defaultValue={Math.min(4294967295, (data[data.length - 1]?.thu_tu ?? 0) + 1)}/></label>
        <button disabled={busy || !selected} className="btn btn-primary btn-sm"><Plus size={16}/> Thêm nổi bật</button>
      </form>
      {!data.length && <div className="card mk-empty"><Star size={32}/>Chưa có sản phẩm nổi bật.</div>}
      {data.map((row, index) => {
        const q = row.quy_cach;
        const rank = eligible?.indexOf(row) ?? -1;
        const status = !row.hien_thi ? 'Đã ẩn' : !q.hien_thi || !products.get(q.ma_san_pham)?.hien_thi ? 'Ngừng bán'
          : !q.so_luong_ton ? 'Hết hàng' : rank < 0 ? 'Dự phòng' : 'Vị trí ' + (rank + 1);
        return <article className="card mk-row" key={row.ma_noi_bat}>
          <div className="mk-main"><strong>{products.get(q.ma_san_pham)?.ten_san_pham}</strong>
            <small>{q.sku} · {q.ten_quy_cach} · Tồn {q.so_luong_ton}</small></div>
          <span className="mk-status" data-on={rank >= 0}>{status}</span>
          <div className="mk-actions mk-arrows">
            <button className="btn btn-outline btn-sm" title="Đưa lên" aria-label={'Đưa lên ' + q.sku}
              disabled={busy || index === 0} onClick={() => move(row, data[index - 1], 'len')}><ArrowUp size={17}/></button>
            <button className="btn btn-outline btn-sm" title="Đưa xuống" aria-label={'Đưa xuống ' + q.sku}
              disabled={busy || index === data.length - 1} onClick={() => move(row, data[index + 1], 'xuong')}><ArrowDown size={17}/></button>
          </div>
          <form className="mk-actions" onSubmit={e => {
            e.preventDefault();
            update(row, { thu_tu: Number(new FormData(e.currentTarget).get('thu_tu')) });
          }}>
            <input className="form-input mk-order" type="number" name="thu_tu" required min={0} max={4294967295} aria-label={'Thứ tự ' + q.sku} defaultValue={row.thu_tu}/>
            <button className="btn btn-outline btn-sm" disabled={busy}>Lưu thứ tự</button>
          </form>
          <div className="mk-actions">
            <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => update(row, { hien_thi: !row.hien_thi })}>{row.hien_thi ? 'Ẩn' : 'Hiện'}</button>
            <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => setRemove(row)}><Trash2 size={14}/> Gỡ</button>
          </div>
        </article>;
      })}
    </>}
    <ConfirmDialog open={!!remove} title="Gỡ khỏi danh sách nổi bật?" confirmLabel="Gỡ"
      description={'Quy cách ' + remove?.quy_cach.sku + ' vẫn được giữ trong danh mục sản phẩm.'}
      onCancel={() => setRemove(undefined)} onConfirm={() => {
        if (remove) run(() => api<void>(featured + '/' + remove.ma_noi_bat, 'DELETE'), 'Đã gỡ sản phẩm khỏi danh sách nổi bật');
        setRemove(undefined);
      }}/>
  </div>;
}
