-- Schema 17 bang nghiep vu, bao gom voucher va don_hang_voucher.
-- Gia, ton va anh theo quy_cach. Giao that bai chua hoan ton.
CREATE TABLE danh_muc (
    ma_danh_muc BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ten_danh_muc VARCHAR(150) NOT NULL UNIQUE,
    mo_ta TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;

CREATE TABLE san_pham (
    ma_san_pham BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_danh_muc BIGINT UNSIGNED NOT NULL,
    ten_san_pham VARCHAR(255) NOT NULL,
    slug VARCHAR(255) NOT NULL UNIQUE,
    thuong_hieu VARCHAR(150),
    mo_ta TEXT,
    thanh_phan TEXT,
    cach_dung TEXT,
    khong_duong TINYINT CHECK (khong_duong IN (0, 1)),
    hien_thi TINYINT NOT NULL DEFAULT 1 CHECK (hien_thi IN (0, 1)),
    INDEX idx_san_pham_danh_muc_hien_thi (ma_danh_muc, hien_thi),
    FOREIGN KEY (ma_danh_muc) REFERENCES danh_muc(ma_danh_muc)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;

CREATE TABLE quy_cach (
    ma_quy_cach BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_san_pham BIGINT UNSIGNED NOT NULL,
    sku VARCHAR(32) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL UNIQUE
        CHECK (CHAR_LENGTH(TRIM(sku)) > 0 AND CHAR_LENGTH(sku) = CHAR_LENGTH(TRIM(sku))),
    ten_quy_cach VARCHAR(150) NOT NULL CHECK (CHAR_LENGTH(TRIM(ten_quy_cach)) > 0),
    thu_tu INT UNSIGNED NOT NULL DEFAULT 0,
    gia_ban BIGINT UNSIGNED NOT NULL CHECK (gia_ban > 0),
    so_luong_ton INT UNSIGNED NOT NULL DEFAULT 0,
    hien_thi TINYINT NOT NULL DEFAULT 1 CHECK (hien_thi IN (0, 1)),
    UNIQUE KEY uq_quy_cach_san_pham_ten (ma_san_pham, ten_quy_cach),
    INDEX idx_quy_cach_san_pham_hien_thi (ma_san_pham, hien_thi, thu_tu),
    FOREIGN KEY (ma_san_pham) REFERENCES san_pham(ma_san_pham)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;

CREATE TABLE san_pham_danh_muc (
    ma_san_pham BIGINT UNSIGNED NOT NULL,
    ma_danh_muc BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (ma_san_pham, ma_danh_muc),
    INDEX idx_san_pham_danh_muc_theo_danh_muc (ma_danh_muc, ma_san_pham),
    FOREIGN KEY (ma_san_pham) REFERENCES san_pham(ma_san_pham) ON DELETE CASCADE,
    FOREIGN KEY (ma_danh_muc) REFERENCES danh_muc(ma_danh_muc)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;

CREATE TABLE anh_quy_cach (
    ma_anh BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_quy_cach BIGINT UNSIGNED NOT NULL,
    duong_dan_anh TEXT NOT NULL,
    thu_tu INT UNSIGNED NOT NULL DEFAULT 0,
    INDEX idx_anh_quy_cach_thu_tu (ma_quy_cach, thu_tu),
    FOREIGN KEY (ma_quy_cach) REFERENCES quy_cach(ma_quy_cach) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;

CREATE TABLE san_pham_noi_bat (
    ma_noi_bat BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_quy_cach BIGINT UNSIGNED NOT NULL,
    thu_tu INT UNSIGNED NOT NULL DEFAULT 0,
    hien_thi TINYINT NOT NULL DEFAULT 1 CHECK (hien_thi IN (0, 1)),
    UNIQUE KEY uq_noi_bat_quy_cach (ma_quy_cach),
    INDEX idx_noi_bat_hien_thi (hien_thi, thu_tu),
    CONSTRAINT fk_noi_bat_quy_cach FOREIGN KEY (ma_quy_cach)
        REFERENCES quy_cach(ma_quy_cach) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;

CREATE TABLE banner (
    ma_banner BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    tieu_de VARCHAR(150),
    duong_dan_anh TEXT NOT NULL CHECK (CHAR_LENGTH(TRIM(duong_dan_anh)) > 0),
    duong_dan_lien_ket TEXT,
    thu_tu INT UNSIGNED NOT NULL DEFAULT 0,
    hien_thi TINYINT NOT NULL DEFAULT 1 CHECK (hien_thi IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;

CREATE TABLE khuyen_mai (
    ma_khuyen_mai BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ten_khuyen_mai VARCHAR(255) NOT NULL CHECK (CHAR_LENGTH(TRIM(ten_khuyen_mai)) > 0),
    phan_tram_giam TINYINT UNSIGNED NOT NULL CHECK (phan_tram_giam BETWEEN 1 AND 99),
    ngay_bat_dau DATE NOT NULL,
    ngay_ket_thuc DATE NOT NULL,
    CHECK (ngay_bat_dau <= ngay_ket_thuc)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;

CREATE TABLE quy_cach_khuyen_mai (
    ma_quy_cach BIGINT UNSIGNED NOT NULL,
    ma_khuyen_mai BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (ma_quy_cach, ma_khuyen_mai),
    FOREIGN KEY (ma_quy_cach) REFERENCES quy_cach(ma_quy_cach) ON DELETE CASCADE,
    FOREIGN KEY (ma_khuyen_mai) REFERENCES khuyen_mai(ma_khuyen_mai)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;

CREATE TABLE khach_hang (
    ma_khach_hang BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ho_ten VARCHAR(150),
    so_dien_thoai VARCHAR(10) NOT NULL UNIQUE
        CHECK (CHAR_LENGTH(so_dien_thoai) = 10 AND so_dien_thoai NOT REGEXP '[^0-9]'),
    xac_minh_so_dien_thoai_luc DATETIME,
    email VARCHAR(254),
    dia_chi TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;

CREATE TABLE danh_gia_san_pham (
    ma_danh_gia BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_san_pham BIGINT UNSIGNED NOT NULL,
    ma_khach_hang BIGINT UNSIGNED NOT NULL,
    so_sao TINYINT UNSIGNED NOT NULL CHECK (so_sao BETWEEN 1 AND 5),
    binh_luan TEXT NOT NULL CHECK (binh_luan REGEXP '[^[:space:]]'),
    ngay_tao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (ma_san_pham, ma_khach_hang),
    FOREIGN KEY (ma_san_pham) REFERENCES san_pham(ma_san_pham),
    FOREIGN KEY (ma_khach_hang) REFERENCES khach_hang(ma_khach_hang)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;

CREATE TABLE xac_thuc_otp (
    so_dien_thoai VARCHAR(10) NOT NULL PRIMARY KEY
        CHECK (CHAR_LENGTH(so_dien_thoai) = 10 AND so_dien_thoai NOT REGEXP '[^0-9]'),
    ma_yeu_cau VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE
        CHECK (CHAR_LENGTH(TRIM(ma_yeu_cau)) > 0),
    ma_otp_hmac VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL
        CHECK (CHAR_LENGTH(TRIM(ma_otp_hmac)) > 0),
    tao_luc BIGINT UNSIGNED NOT NULL,
    het_han_luc BIGINT UNSIGNED NOT NULL,
    so_lan_thu INT UNSIGNED NOT NULL DEFAULT 0,
    da_dung_luc BIGINT UNSIGNED,
    INDEX idx_xac_thuc_otp_het_han (het_han_luc),
    CHECK (het_han_luc > tao_luc),
    CHECK (da_dung_luc IS NULL OR (da_dung_luc >= tao_luc AND da_dung_luc < het_han_luc))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;

CREATE TABLE quan_tri_vien (
    ma_quan_tri_vien BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ten_dang_nhap VARCHAR(100) NOT NULL UNIQUE
        CHECK (CHAR_LENGTH(TRIM(ten_dang_nhap)) > 0 AND ten_dang_nhap = TRIM(ten_dang_nhap)),
    mat_khau_bam VARCHAR(255) NOT NULL CHECK (CHAR_LENGTH(TRIM(mat_khau_bam)) > 0),
    dang_hoat_dong TINYINT NOT NULL DEFAULT 1 CHECK (dang_hoat_dong IN (0, 1)),
    ngay_tao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;

CREATE TABLE don_hang (
    ma_don_hang BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_tra_cuu VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
    ma_khach_hang BIGINT UNSIGNED,
    ten_nguoi_nhan VARCHAR(150) NOT NULL,
    so_dien_thoai_nhan VARCHAR(10) NOT NULL
        CHECK (CHAR_LENGTH(so_dien_thoai_nhan) = 10 AND so_dien_thoai_nhan NOT REGEXP '[^0-9]'),
    dia_chi_giao TEXT NOT NULL,
    ghi_chu TEXT,
    phi_giao_hang BIGINT UNSIGNED NOT NULL DEFAULT 0,
    trang_thai VARCHAR(20) COLLATE utf8mb4_bin NOT NULL DEFAULT 'cho_xac_nhan',
    thu_cod_luc DATETIME,
    giao_that_bai_luc DATETIME,
    ly_do_giao_that_bai TEXT,
    hoan_kho_luc DATETIME,
    ngay_dat DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_don_hang_trang_thai_ngay (trang_thai, ngay_dat),
    FOREIGN KEY (ma_khach_hang) REFERENCES khach_hang(ma_khach_hang),
    CONSTRAINT chk_don_hang_trang_thai
        CHECK (trang_thai IN ('cho_xac_nhan', 'da_xac_nhan', 'dang_giao', 'hoan_tat', 'giao_that_bai', 'da_hoan_hang', 'da_huy')),
    CONSTRAINT chk_don_hang_hoan_tat
        CHECK (trang_thai <> 'hoan_tat' OR thu_cod_luc IS NOT NULL),
    CONSTRAINT chk_don_hang_giao_that_bai
        CHECK (trang_thai <> 'giao_that_bai' OR (giao_that_bai_luc IS NOT NULL AND ly_do_giao_that_bai IS NOT NULL AND CHAR_LENGTH(TRIM(ly_do_giao_that_bai)) > 0 AND hoan_kho_luc IS NULL)),
    CONSTRAINT chk_don_hang_hoan_kho
        CHECK (hoan_kho_luc IS NULL OR trang_thai IN ('da_hoan_hang', 'da_huy')),
    CONSTRAINT chk_don_hang_da_hoan_hang
        CHECK (trang_thai <> 'da_hoan_hang' OR (giao_that_bai_luc IS NOT NULL AND hoan_kho_luc IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;

CREATE TABLE chi_tiet_don_hang (
    ma_don_hang BIGINT UNSIGNED NOT NULL,
    ma_quy_cach BIGINT UNSIGNED NOT NULL,
    ten_san_pham_luc_dat VARCHAR(255) NOT NULL,
    ten_quy_cach_luc_dat VARCHAR(150) NOT NULL,
    so_luong INT UNSIGNED NOT NULL CHECK (so_luong > 0),
    don_gia_luc_dat BIGINT UNSIGNED NOT NULL CHECK (don_gia_luc_dat > 0),
    PRIMARY KEY (ma_don_hang, ma_quy_cach),
    FOREIGN KEY (ma_don_hang) REFERENCES don_hang(ma_don_hang),
    FOREIGN KEY (ma_quy_cach) REFERENCES quy_cach(ma_quy_cach)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;

CREATE TABLE voucher (
    ma_voucher BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_ap_dung VARCHAR(32) CHARACTER SET ascii NOT NULL UNIQUE CHECK (CHAR_LENGTH(TRIM(ma_ap_dung)) > 0),
    ten_voucher VARCHAR(150) NOT NULL CHECK (CHAR_LENGTH(TRIM(ten_voucher)) > 0),
    loai_giam VARCHAR(16) NOT NULL CHECK (loai_giam IN ('phan_tram','so_tien','van_chuyen')),
    gia_tri_giam BIGINT UNSIGNED NOT NULL CHECK (gia_tri_giam > 0),
    giam_toi_da BIGINT UNSIGNED NULL CHECK (giam_toi_da > 0),
    don_toi_thieu BIGINT UNSIGNED NOT NULL DEFAULT 0,
    gioi_han_su_dung INT UNSIGNED NULL CHECK (gioi_han_su_dung > 0),
    da_su_dung INT UNSIGNED NOT NULL DEFAULT 0,
    ngay_bat_dau DATE NOT NULL,
    ngay_ket_thuc DATE NOT NULL,
    hien_thi TINYINT NOT NULL DEFAULT 1 CHECK (hien_thi IN (0,1)),
    CHECK (ngay_bat_dau <= ngay_ket_thuc),
    CHECK (loai_giam <> 'phan_tram' OR gia_tri_giam <= 100),
    CHECK (gioi_han_su_dung IS NULL OR da_su_dung <= gioi_han_su_dung)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;

CREATE TABLE don_hang_voucher (
    ma_don_hang BIGINT UNSIGNED NOT NULL,
    ma_voucher BIGINT UNSIGNED NOT NULL,
    nhom_voucher VARCHAR(16) NOT NULL CHECK (nhom_voucher IN ('tien_hang','van_chuyen')),
    ma_ap_dung_luc_dat VARCHAR(32) CHARACTER SET ascii NOT NULL,
    so_tien_giam BIGINT UNSIGNED NOT NULL CHECK (so_tien_giam > 0),
    PRIMARY KEY (ma_don_hang, ma_voucher),
    UNIQUE (ma_don_hang, nhom_voucher),
    FOREIGN KEY (ma_don_hang) REFERENCES don_hang(ma_don_hang),
    FOREIGN KEY (ma_voucher) REFERENCES voucher(ma_voucher)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci;
