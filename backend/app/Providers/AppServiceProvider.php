<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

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

        //ログインのリクエスト回数制限
        RateLimiter::for('login', function (Request $request) {
            $email = $request->input('email');

            $email = is_string($email)
                ? Str::lower(trim($email))
                : '';

            return [
                //同一IP：一分間に30回
                Limit::perMinute(30)
                    ->by('login-ip:'.$request->ip()),

                //同一メールアドレス＋IP：一分間に5回
                Limit::perMinute(5)
                    ->by('login-Email-ip:'.hash(
                        'sha256',
                        $email.'|'.$request->ip()
                    )),
                ];
        });

        //新規登録のリクエスト回数制限
        RateLimiter::for('register', function (Request $request) {
            return Limit::perMinute(5)
                ->by('register-ip:'.$request->ip());
        });
    }
}
