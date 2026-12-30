<?php

namespace App\Providers;

use App\Services\StoreSnapshot;
use Illuminate\Auth\Access\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\URL;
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
    }
}
