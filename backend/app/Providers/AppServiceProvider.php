<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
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
        // APIのリクエスト回数制限
        RateLimiter::for('api', function (Request $request) {
            $user = $request->user();

            if ($user !== null) {
                // ログイン済み：1分間に120回
                return Limit::perMinute(120)
                    ->by('user:'.$user->id);
            }

            // ゲスト：1分間に60回
            return Limit::perMinute(60)
                ->by('guest:'.$request->ip());
        });
    }
}
