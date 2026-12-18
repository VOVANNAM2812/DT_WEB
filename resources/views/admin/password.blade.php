<!doctype html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Đổi mật khẩu quản trị</title>
</head>
<body>
<main>
    <h1>Đổi mật khẩu quản trị</h1>
    <p>Tài khoản {{ auth('admin')->user()->ten_dang_nhap }} sẽ đăng xuất trên mọi thiết bị sau khi đổi mật khẩu.</p>
    @foreach ($errors->all() as $error)
        <p role="alert">{{ $error }}</p>
    @endforeach
    <form action="{{ route('admin.password.update') }}" method="post">
        @csrf
        <p><label>Mật khẩu hiện tại <input type="password" name="current_password" autocomplete="current-password" required></label></p>
        <p><label>Mật khẩu mới <input type="password" name="password" autocomplete="new-password" minlength="8" maxlength="72" required></label></p>
        <p>Ít nhất 8 ký tự, tối đa 72 byte.</p>
        <p><label>Nhập lại mật khẩu mới <input type="password" name="password_confirmation" autocomplete="new-password" required></label></p>
        <button type="submit">Đổi mật khẩu và đăng xuất</button>
    </form>
</main>
</body>
</html>
