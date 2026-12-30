<!doctype html>
<html lang="vi">

<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="csrf-token" content="{{ csrf_token() }}" />
    <meta name="app-base-url" content="{{ rtrim(asset(''), '/') }}/" />
    <title>DT FOOD — Yến Sào & Rong Nho Khánh Hòa Chính Hãng</title>
    <link rel="icon" type="image/webp" href="{{ asset('images/logo/logo-64.webp') }}" />
    <link rel="alternate icon" type="image/png" href="{{ asset('images/logo/logo.png') }}" />
    <link rel="preload" as="image" type="image/webp" href="{{ asset('images/logo/logo-128.webp') }}" />
    <link rel="preload" as="image" type="image/webp" href="{{ asset('images/logo/logo-192.webp') }}" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
        href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400&family=Playfair+Display:wght@600;700&display=swap"
        rel="stylesheet"
    />
    @viteReactRefresh
    @vite(['resources/ts/main.tsx'])
</head>

<body>
    <div id="root"></div>
</body>

</html>
