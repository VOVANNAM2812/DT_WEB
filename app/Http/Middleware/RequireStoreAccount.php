<?php

namespace App\Http\Middleware;

use App\Services\AdminSession;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class RequireStoreAccount
{
    public function handle(Request $request, Closure $next, string $guard): Response
    {
        $account = Auth::guard($guard);
        $sessionKey = $guard === 'admin' ? 'store.admin_id' : 'store.customer_id';
        $id = $request->session()->get($sessionKey);
        $user = $guard === 'admin' ? AdminSession::current($request)
            : ($id === null ? null : $account->onceUsingId($id));

        if (! $user) {
            $request->session()->forget($sessionKey);
            if ($guard === 'admin' && ! $request->expectsJson()) {
                return redirect()->guest(route('admin.login'));
            }

            return response()->json(['message' => 'Vui lòng đăng nhập.'], 401);
        }

        $account->setUser($user);

        return $next($request);
    }
}
