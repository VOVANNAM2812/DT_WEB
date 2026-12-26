export interface DanhMuc {
  ma_danh_muc: number;
  ten_danh_muc: string;
  mo_ta: string | null;
}

export interface SanPham {
  ma_san_pham: number;
  ma_danh_muc: number;
  ten_san_pham: string;
  slug: string;
  thuong_hieu: string | null;
  mo_ta: string | null;
  thanh_phan: string | null;
  cach_dung: string | null;
  khong_duong: 0 | 1 | null;
  hien_thi: 0 | 1;
}

export interface QuyCach {
  ma_quy_cach: number;
  ma_san_pham: number;
  sku: string;
  ten_quy_cach: string;
  thu_tu: number;
  gia_ban: number;
  gia_sau_giam?: number;
  phan_tram_giam?: number;
  so_luong_ton: number;
  hien_thi: 0 | 1;
}

export interface SanPhamDanhMuc {
  ma_san_pham: number;
  ma_danh_muc: number;
}

export interface AnhQuyCach {
  ma_anh: number;
  ma_quy_cach: number;
  duong_dan_anh: string;
  thu_tu: number;
}

export interface Banner {
  ma_banner: number;
  tieu_de: string | null;
  duong_dan_anh: string;
  duong_dan_anh_mobile?: string | null;
  vi_tri_anh?: string | null;
  vi_tri_anh_mobile?: string | null;
  duong_dan_lien_ket: string | null;
  thu_tu: number;
  hien_thi: 0 | 1;
}

export interface KhuyenMai {
  ma_khuyen_mai: number;
  ten_khuyen_mai: string;
  phan_tram_giam: number;
  ngay_bat_dau: string; // YYYY-MM-DD HH:mm:ss
  ngay_ket_thuc: string; // YYYY-MM-DD HH:mm:ss
}

export interface QuyCachKhuyenMai {
  ma_quy_cach: number;
  ma_khuyen_mai: number;
}

export interface KhachHang {
  ma_khach_hang: number;
  ho_ten: string | null;
  so_dien_thoai: string;
  xac_minh_so_dien_thoai_luc: string | null;
  email: string | null;
  dia_chi: string | null;
}

export interface DanhGiaSanPham {
  ma_danh_gia: number;
  ma_san_pham: number;
  ma_khach_hang: number;
  so_sao: number; // 1..5
  binh_luan: string;
  ngay_tao: string;
}

export interface XacThucOtp {
  so_dien_thoai: string;
  ma_yeu_cau: string;
  ma_otp_hmac: string;
  tao_luc: number; // Unix timestamp (seconds)
  het_han_luc: number;
  so_lan_thu: number;
  da_dung_luc: number | null;
}

export interface QuanTriVien {
  ma_quan_tri_vien: number;
  ten_dang_nhap: string;
  mat_khau_bam: string;
  dang_hoat_dong: 0 | 1;
  ngay_tao: string;
}

export type TrangThaiDonHang =
  | 'cho_xac_nhan'
  | 'da_xac_nhan'
  | 'dang_giao'
  | 'hoan_tat'
  | 'giao_that_bai'
  | 'da_hoan_hang'
  | 'da_huy';

export interface DonHangVoucher {
  ma_voucher: number;
  nhom_voucher: 'tien_hang' | 'van_chuyen';
  ma_ap_dung_luc_dat: string;
  so_tien_giam: number;
}

export interface DonHang {
  vouchers?: DonHangVoucher[];
  ma_don_hang: number;
  ma_tra_cuu: string;
  ma_khach_hang: number | null;
  ten_nguoi_nhan: string;
  so_dien_thoai_nhan: string;
  dia_chi_giao: string;
  ghi_chu: string | null;
  phi_giao_hang: number;
  trang_thai: TrangThaiDonHang;
  trang_thai_tiep_theo: TrangThaiDonHang[];
  thu_cod_luc: string | null;
  giao_that_bai_luc: string | null;
  ly_do_giao_that_bai: string | null;
  hoan_kho_luc: string | null;
  ngay_dat: string;
}

export interface ChiTietDonHang {
  ma_don_hang: number;
  ma_quy_cach: number;
  ten_san_pham_luc_dat: string;
  ten_quy_cach_luc_dat: string;
  so_luong: number;
  don_gia_luc_dat: number;
}

export interface DatabaseSchema {
  san_pham_noi_bat: { ma_noi_bat: number; ma_quy_cach: number; thu_tu: number; hien_thi: number }[];
  danh_muc: DanhMuc[];
  san_pham: SanPham[];
  quy_cach: QuyCach[];
  san_pham_danh_muc: SanPhamDanhMuc[];
  anh_quy_cach: AnhQuyCach[];
  banner: Banner[];
  khuyen_mai: KhuyenMai[];
  quy_cach_khuyen_mai: QuyCachKhuyenMai[];
  khach_hang: KhachHang[];
  danh_gia_san_pham: DanhGiaSanPham[];
  xac_thuc_otp: XacThucOtp[];
  quan_tri_vien: QuanTriVien[];
  don_hang: DonHang[];
  chi_tiet_don_hang: ChiTietDonHang[];
}

export interface CartItem {
  ma_quy_cach: number;
  so_luong: number;
}

export interface StoreSettings {
  otpEnabled: boolean;
  companyName: string;
  hotline: string;
  salesPhone: string;
  email: string;
  address: string;
  freeShippingThreshold: number;
  defaultShippingFee: number;
}

export interface StockImportItem {
  ma_quy_cach: number;
  ma_san_pham: number;
  sku: string;
  ten_san_pham: string;
  ten_quy_cach: string;
  so_luong_nhap: number;
  don_gia_nhap: number;
  ton_truoc: number;
  ton_sau: number;
}

export interface StockImportReceipt {
  ma_phieu: string;
  ngay_nhap: string;
  nha_cung_cap: string;
  nguoi_nhap: string;
  ghi_chu: string | null;
  tong_so_luong: number;
  tong_gia_tri: number;
  chi_tiet: StockImportItem[];
}
