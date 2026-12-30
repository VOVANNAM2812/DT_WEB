<?php

namespace App\Providers;

use App\Services\StoreSnapshot;
use Illuminate\Auth\Access\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Facades\View;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        if (str_starts_with((string) config('app.url'), 'https://')) {
            URL::forceScheme('https');
        }

        Gate::define('manage-catalog', function ($user = null): Response {
            return app(StoreSnapshot::class)->admin(request())
                ? Response::allow()
                : Response::denyWithStatus(401, 'Vui lòng đăng nhập quản trị.');
        });

        View::composer('app', function ($view): void {
            $json = null;
            try {
                $request = request();
                if ($request->hasSession()) {
                    $json = json_encode(
                        app(StoreSnapshot::class)->data($request),
                        JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
                    ) ?: null;
                }
            } catch (\Throwable) {
                $json = null;
            }
            $view->with('initialStoreJson', $json);
        });
    }
}
