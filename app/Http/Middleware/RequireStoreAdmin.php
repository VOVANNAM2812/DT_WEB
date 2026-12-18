<?php

namespace App\Http\Middleware;

use App\Services\StoreSnapshot;
use Closure;
use Illuminate\Http\Request;

class RequireStoreAdmin
{
    public function handle(Request $request, Closure $next)
    {
        abort_unless(app(StoreSnapshot::class)->admin($request), 401, 'Vui lòng đăng nhập quản trị.');

        return $next($request);
    }
}
