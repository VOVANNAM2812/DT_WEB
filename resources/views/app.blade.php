<!doctype html>
<html lang="vi">

<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="csrf-token" content="{{ csrf_token() }}" />
    <meta name="app-base-url" content="{{ rtrim(asset(''), '/') }}/" />
    <title>DT FOOD — Yến Sào & Rong Nho Khánh Hòa Chính Hãng</title>
    <link rel="icon" type="image/webp" href="{{ asset('images/logo/logo-64.webp') }}" />
    <script>
        // Trì hoãn Google Fonts sau khi trang tải xong (và bỏ qua khi bật chế độ tiết kiệm dữ liệu)
        // để không tranh băng thông 3G với JS, API và ảnh sản phẩm.
        (function () {
            var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
            if (conn && conn.saveData) return;
            var loadFonts = function () {
                var link = document.createElement('link');
                link.rel = 'stylesheet';
                link.href = 'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400&family=Playfair+Display:wght@600;700&display=swap';
                document.head.appendChild(link);
            };
            if (document.readyState === 'complete') {
                loadFonts();
            } else {
                window.addEventListener('load', loadFonts, { once: true });
            }
        })();
    </script>
    <noscript>
        <link
            href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400&family=Playfair+Display:wght@600;700&display=swap"
            rel="stylesheet"
        />
    </noscript>
    @viteReactRefresh
    @vite(['resources/ts/main.tsx'])
</head>

<body>
    <div id="root"></div>
</body>

</html>
