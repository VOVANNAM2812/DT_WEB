<!doctype html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Đăng nhập quản trị DT_WEB</title>
</head>
<body>
    <main>
        <h1>Đăng nhập quản trị</h1>
        @if (session('status')) <p role="status">{{ session('status') }}</p> @endif
        <p><a href="{{ route('admin.password') }}">Đổi mật khẩu</a> · Quên mật khẩu? Liên hệ người vận hành máy chủ.</p>
        <form action="{{ route('admin.login.store') }}" method="post">
            @csrf
            <p><label>Tên đăng nhập <input name="ten_dang_nhap" value="{{ old('ten_dang_nhap') }}" autocomplete="username" required maxlength="100"></label></p>
            <p><label>Mật khẩu <input name="password" type="password" autocomplete="current-password" required maxlength="72"></label></p>
            @foreach ($errors->all() as $error)
                <p role="alert">{{ $error }}</p>
            @endforeach
            <button type="submit">Đăng nhập</button>
        </form>
    </main>
</body>
</html>
