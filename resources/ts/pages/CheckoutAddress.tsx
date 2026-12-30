import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import '../../css/CheckoutAddress.css';

type Place = { code: number; name: string };
const empty = { province: '', ward: '', street: '' };
const endpoint = '/api/dia-chi/tinh-thanh';
const normalize = (s: string) => s.trim().toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/^(tinh|thanh pho|tp\.?)\s+/, '');

function usePlaces(url: string, retry: number) {
  const [places, setPlaces] = useState<Place[]>([]);
  const [status, setStatus] = useState('');
  useEffect(() => {
    setPlaces([]);
    setStatus('');
    if (!url) return;
    const controller = new AbortController();
    setStatus('Đang tải…');
    fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } })
      .then(async response => {
        if (!response.ok) throw new Error();
        const { data } = await response.json();
        if (!Array.isArray(data)) throw new Error();
        if (!controller.signal.aborted) {
          setPlaces(data);
          setStatus('');
        }
      }).catch(() => {
        if (!controller.signal.aborted) setStatus('Không tải được gợi ý. Bạn có thể nhập tay.');
      });
    return () => controller.abort();
  }, [url, retry]);
  return { places, status };
}

export function CheckoutAddress({ profile, onChange }: { profile: string; onChange: (value: string) => void }) {
  const [fields, setFields] = useState(empty);
  const [saved, setSaved] = useState(profile);
  const [open, setOpen] = useState('');
  const [active, setActive] = useState(-1);
  useEffect(() => {
    if (active >= 0) document.getElementById('option-' + open + '-' + active)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);
  const [retry, setRetry] = useState(0);
  const provinceInput = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const provinces = usePlaces(endpoint, retry);
  const selected = provinces.places.find(p => normalize(p.name) === normalize(fields.province));
  const wards = usePlaces(selected ? endpoint + '/' + selected.code + '/phuong-xa' : '', retry);
  const address = [fields.street, fields.ward, fields.province]
    .map(value => value.trim()).filter(Boolean).join(', ');
  useEffect(() => { onChange(saved || address); }, [address, saved, onChange]);

  function change(key: keyof typeof empty, value: string) {
    setFields(prev => ({ ...prev, ...(key === 'province' ? { ward: '' } : {}), [key]: value }));
  }
  function reset() {
    setFields(empty);
    setSaved('');
    requestAnimationFrame(() => provinceInput.current?.focus());
  }
  function confirm() {
    for (const input of previewRef.current?.querySelectorAll('input') ?? []) {
      input.setCustomValidity(input.required && !input.value.trim() ? 'Vui lòng nhập thông tin này.' : '');
      if (!input.reportValidity()) return;
    }
    if (address.length >= 10 && address.length <= 255) setSaved(address);
  }

  if (saved) return (
    <div className="delivery-editor">
      <div className="delivery-preview" role="status">
        <strong>Địa chỉ nhận hàng</strong>
        <div>{saved}</div>
      </div>
      <div className="delivery-actions">
        <button type="button" onClick={() => setSaved('')}>{saved === profile ? 'Nhập địa chỉ khác' : 'Chỉnh sửa'}</button>
        <button type="button" onClick={reset}><RotateCcw size={16} /> Làm mới</button>
      </div>
    </div>
  );

  function field(key: keyof typeof empty, title: string, hint: string, placeholder: string, required = false) {
    const province = key === 'province';
    const list = province ? provinces : key === 'ward' ? wards : null;
    const query = normalize(fields[key]);
    const options = open === key && list ? list.places.filter(place =>
      normalize(place.name).includes(query) || String(place.code).startsWith(query)) : [];
    const visible = options.length > 0;
    function select(place: Place) {
      if (fields[key] !== place.name) change(key, place.name);
      setOpen('');
      setActive(-1);
    }
    return <div>
      <label htmlFor={'delivery-' + key}>
        <span>{title}{required && <b> *</b>}</span><small>{list?.status || hint}</small>
      </label>
      <div className="delivery-row">
        <input id={'delivery-' + key} ref={province ? provinceInput : undefined}
          placeholder={placeholder} required={required} value={fields[key]} autoComplete="off"
          maxLength={key === 'street' ? 200 : 80} pattern={required ? '.*\\S.*' : undefined}
          role={list ? 'combobox' : undefined}
          aria-autocomplete={list ? 'list' : undefined}
          aria-expanded={list ? visible : undefined}
          aria-controls={visible ? 'options-' + key : undefined}
          aria-activedescendant={options[active] ? 'option-' + key + '-' + active : undefined}
          onFocus={() => {
            if (list?.status.startsWith('Không')) setRetry(n => n + 1);
            setOpen(key);
            setActive(-1);
          }}
          onClick={() => setOpen(key)}
          onBlur={() => { setOpen(''); setActive(-1); }}
          onKeyDown={e => {
            if (!list || e.nativeEvent.isComposing) return;
            if (e.key === 'Escape') { setOpen(''); setActive(-1); }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              setOpen(key);
              setActive(e.key === 'ArrowDown' ? Math.min(active + 1, options.length - 1) : Math.max(active - 1, 0));
            }
            if (e.key === 'Enter' && visible) {
              e.preventDefault();
              select(options[active] ?? options[0]);
            }
          }}
          onChange={e => {
            e.target.setCustomValidity('');
            setOpen(key);
            setActive(-1);
            change(key, e.target.value);
          }} />
        {visible && <div role="listbox" aria-label={title} id={'options-' + key} className="delivery-options">
          {options.map((place, i) => (
            <div key={place.code} id={'option-' + key + '-' + i} role="option"
              aria-selected={active === i} onMouseDown={e => e.preventDefault()} onClick={() => select(place)}>
              <span>{place.name}</span><small>Mã: {place.code}</small>
            </div>
          ))}
        </div>}
      </div>
    </div>;
  }
  return <div className="delivery-editor" ref={previewRef}>
    {field('province', 'Tỉnh / Thành phố', 'Nhập tên để tìm trong 34 tỉnh, thành', 'Gõ tên Tỉnh / Thành phố (VD: Hà Nội, Hồ Chí Minh)...', true)}
    {field('ward', 'Phường / Xã', 'Nhập tự do hoặc chọn tỉnh để có gợi ý', 'Gõ tên Phường / Xã (VD: Phường Ba Đình)...', true)}
    {field('street', 'Số nhà, tên đường / thôn / xóm', 'Tùy chọn', 'VD: Số 123 Nguyễn Trãi')}
    <div className="delivery-preview" aria-live="polite">
      <strong>Xem trước địa chỉ nhận hàng</strong>
      {address || <em>Nhập thông tin tỉnh thành</em>}
      {fields.province && fields.ward && (address.length < 10 || address.length > 255) &&
        <div role="alert">Địa chỉ cần từ 10 đến 255 ký tự.</div>}
    </div>
    <div className="delivery-actions">
      <button type="button" className="delivery-confirm" onClick={confirm}><CheckCircle2 size={17} /> Xác nhận &amp; Lưu</button>
      <button type="button" onClick={reset}><RotateCcw size={16} /> Làm mới</button>
      {profile && <button type="button" onClick={() => { setFields(empty); setSaved(profile); }}>Dùng địa chỉ hồ sơ</button>}
    </div>
  </div>;
}
