import type { DatabaseSchema, StoreSettings, StockImportReceipt, DonHang, ChiTietDonHang } from '../types';

export interface StoreSnapshot {
  db: DatabaseSchema;
  settings: StoreSettings;
  session: { currentAdminId: number | null; currentCustomerId: number | null };
  stockReceipts: StockImportReceipt[];
  csrfToken: string;
}

export type OrderDetail = DonHang & {
  chi_tiet: ChiTietDonHang[];
  tien_hang: number;
  tong_tien: number;
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Laravel serves React and the API on the same origin. Keep session cookies HTTP-only.
export async function api<T>(path: string, method = 'GET', body?: unknown, key?: string): Promise<T> {
  const token = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]');
  const response = await fetch('/api/' + path, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(method !== 'GET' && token && { 'X-CSRF-TOKEN': token.content }),
      ...(key && { 'Idempotency-Key': key }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const reason = data?.errors && Object.values(data.errors).flat()[0];
    const message = response.status === 419 ? 'Phiên đã hết hạn. Vui lòng thử lại.'
      : response.status === 503 ? (data?.message || 'Dịch vụ tạm thời chưa sẵn sàng. Vui lòng thử lại sau.')
      : response.status >= 500 ? 'Máy chủ chưa xử lý được yêu cầu. Vui lòng thử lại.'
      : reason || data?.message || 'Phản hồi của máy chủ không hợp lệ.';
    throw new ApiError(response.status, message);
  }
  if (data.csrfToken && token) token.content = data.csrfToken;
  return data as T;
}
