import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { resolveAssetUrl } from '../utils/format';

export const LoginPage: React.FC = () => {
  const { requestOtp, verifyOtp, settings } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const from =
    (location.state as { from?: string } | null)?.from ||
    '/thong-tin-khach-hang/thong-tin-ca-nhan';

  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState('');
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const otpInputRef = useRef<HTMLInputElement | null>(null);

  const isPhoneValid = /^0[0-9]{9}$/.test(phone);
  const isOtpComplete = /^[0-9]{6}$/.test(otp);
  const busy = sendingOtp || verifyingOtp;
  const isPhoneLocked = busy || otpSent;

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  if (!settings.otpEnabled) {
    return (
      <div className="mx-auto my-8 w-full max-w-[420px]">
        <div className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-7 shadow-xs">
          <h1 className="text-lg font-bold text-stone-900">Đăng nhập OTP đang tạm tắt</h1>
          <p className="mt-2 text-sm text-stone-600">
            Bạn vẫn có thể đặt hàng trực tiếp và tra cứu đơn bằng số điện thoại.
          </p>
          <div className="mt-5 flex gap-2.5">
            <Link
              to="/"
              className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Xem sản phẩm
            </Link>
            <Link
              to="/tra-cuu-don-hang"
              className="inline-flex h-10 flex-1 items-center justify-center rounded-xl border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-700 hover:bg-stone-50"
            >
              Tra cứu đơn
            </Link>
          </div>
          <div className="mt-5 border-t border-stone-100 pt-4 text-center text-xs text-stone-500">
            <Link to="/admin/dang-nhap" className="font-semibold text-brand-600 hover:underline">
              Đăng nhập quản trị
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handlePhoneChange = (raw: string) => {
    if (isPhoneLocked) return;
    let digits = raw.trim().replace(/^\+84\s*/, '0').replace(/[^0-9]/g, '');
    if (/^84[0-9]{9}$/.test(digits)) {
      digits = '0' + digits.slice(2);
    }
    setPhone(digits.slice(0, 10));
    if (error) setError('');
  };

  const handleResetPhone = () => {
    if (busy) return;
    setOtpSent(false);
    setOtp('');
    setCooldown(0);
    setError('');
    window.setTimeout(() => {
      phoneInputRef.current?.focus();
      phoneInputRef.current?.select();
    }, 40);
  };

  const sendOtpCode = async () => {
    if (busy || cooldown > 0) return;
    setError('');
    if (!isPhoneValid) {
      setError('Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0.');
      return;
    }
    setSendingOtp(true);
    try {
      const res = await requestOtp(phone);
      if (!res.ok) {
        setError(res.error ?? 'Không thể gửi mã OTP. Vui lòng thử lại.');
        return;
      }
      setOtp('');
      setOtpSent(true);
      setCooldown(30);
      window.setTimeout(() => otpInputRef.current?.focus(), 40);
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');

    if (!isPhoneValid) {
      setError('Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0.');
      return;
    }
    if (!otpSent) {
      setError('Vui lòng nhấn "Nhận mã" trước khi đăng nhập.');
      return;
    }
    if (!isOtpComplete) {
      setError('Vui lòng nhập đủ 6 chữ số OTP.');
      otpInputRef.current?.focus();
      return;
    }

    setVerifyingOtp(true);
    try {
      const res = await verifyOtp(phone, otp);
      if (!res.ok) {
        setError(res.error ?? 'Mã OTP không đúng hoặc đã hết hạn.');
        return;
      }
      navigate(from, { replace: true });
    } finally {
      setVerifyingOtp(false);
    }
  };

  return (
    <div className="mx-auto my-6 sm:my-10 w-full max-w-[420px]">
      <div className="rounded-2xl border border-stone-200/90 bg-white p-6 sm:p-8 shadow-xs">
        <div className="text-center">
          <img
            src={resolveAssetUrl('/images/logo/logo-128.webp')}
            alt="Siêu thị DT"
            className="mx-auto h-11 w-11 rounded-xl border border-stone-200/80 bg-stone-50 p-1.5 object-contain"
          />
          <h1 className="mt-3.5 text-xl font-bold text-stone-900">Đăng nhập</h1>
          <p className="mt-1 text-xs sm:text-sm text-stone-500">
            Nhập số điện thoại để nhận mã xác thực OTP
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleVerifySubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="login-phone-input"
                className="text-xs font-semibold text-stone-700"
              >
                Số điện thoại
              </label>
              {otpSent && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResetPhone}
                  className="text-xs font-semibold text-brand-600 transition-colors hover:text-brand-700 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Đổi số điện thoại
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <input
                ref={phoneInputRef}
                id="login-phone-input"
                type="tel"
                required
                maxLength={15}
                inputMode="numeric"
                autoComplete="tel"
                disabled={isPhoneLocked}
                readOnly={isPhoneLocked}
                aria-readonly={isPhoneLocked}
                value={phone}
                onChange={(e) => handlePhoneChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !otpSent) {
                    e.preventDefault();
                    void sendOtpCode();
                  }
                }}
                placeholder="0908111222"
                className="h-11 min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-3.5 text-sm font-medium text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/15 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500"
              />
              <button
                type="button"
                disabled={busy || cooldown > 0 || !isPhoneValid}
                onClick={() => void sendOtpCode()}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-brand-600 bg-white px-3.5 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-50 disabled:cursor-not-allowed disabled:border-stone-200 disabled:bg-stone-100 disabled:text-stone-400"
              >
                {sendingOtp && <Loader2 size={13} className="animate-spin" />}
                <span>
                  {sendingOtp
                    ? 'Đang gửi...'
                    : cooldown > 0
                      ? `Gửi lại (${cooldown}s)`
                      : otpSent
                        ? 'Gửi lại'
                        : 'Nhận mã'}
                </span>
              </button>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="login-otp-input" className="text-xs font-semibold text-stone-700">
                Mã OTP
              </label>
              {otpSent && (
                <span className="text-[11px] font-medium text-brand-700">
                  Đã gửi mã tới {phone}
                </span>
              )}
            </div>
            <input
              ref={otpInputRef}
              id="login-otp-input"
              type="text"
              required
              maxLength={6}
              inputMode="numeric"
              autoComplete="one-time-code"
              disabled={busy}
              value={otp}
              onChange={(e) => {
                setOtp(e.target.value.replace(/[^0-9]/g, '').slice(0, 6));
                if (error) setError('');
              }}
              placeholder="Nhập mã OTP 6 chữ số"
              className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm font-medium tracking-widest text-stone-900 placeholder:tracking-normal placeholder:font-normal placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/15 disabled:bg-stone-100"
            />
          </div>

          <button
            type="submit"
            disabled={busy || !isPhoneValid || !isOtpComplete}
            className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {verifyingOtp && <Loader2 size={15} className="animate-spin" />}
            <span>{verifyingOtp ? 'Đang xác nhận...' : 'Đăng nhập'}</span>
          </button>
        </form>

        <div className="mt-6 border-t border-stone-100 pt-4 text-center text-xs text-stone-500">
          <Link to="/admin/dang-nhap" className="hover:text-brand-600 hover:underline">
            Đăng nhập quản trị
          </Link>
        </div>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => <LoginPage />;
export const ForgotPasswordPage: React.FC = () => <LoginPage />;
