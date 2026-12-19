<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthRateLimitTest extends TestCase
{
    use RefreshDatabase;

    // 同一メールアドレスとIPで6回目のログインを制限
    public function test_login_is_rate_limited_by_email_and_ip(): void
    {
        $credentials = [
            'email' => 'login@example.com',
            'password' => 'wrongpassword',
        ];

        // 5回目までは認証処理が実行される
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/login', $credentials)
                ->assertStatus(422);
        }

        // 6回目は回数制限
        $this->postJson('/login', $credentials)
            ->assertStatus(429)
            ->assertHeader('Retry-After');

        $this->assertGuest('web');
    }

    // 同一IPからの31回目のログインを制限
    public function test_login_is_rate_limited_by_ip(): void
    {
        // 異なるメールアドレスで30回リクエスト
        for ($i = 0; $i < 30; $i++) {
            $this->postJson('/login', [
                'email' => "user{$i}@example.com",
                'password' => 'wrongpassword',
            ])->assertStatus(422);
        }

        // 31回目は回数制限
        $this->postJson('/login', [
            'email' => 'another@example.com',
            'password' => 'wrongpassword',
        ])->assertStatus(429);

        $this->assertGuest('web');
    }

    // 同一IPからの6回目の新規登録を制限
    public function test_registration_is_rate_limited_by_ip(): void
    {
        // 5件までは登録成功
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/register', [
                'name' => 'Test User',
                'email' => "register{$i}@example.com",
                'password' => 'password123',
                'password_confirmation' => 'password123',
            ])->assertStatus(201);
        }

        // 6件目は登録拒否
        $this->postJson('/register', [
            'name' => 'Blocked User',
            'email' => 'blocked@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(429);

        // 拒否されたユーザーが保存されていないことを確認
        $this->assertDatabaseMissing('users', [
            'email' => 'blocked@example.com',
        ]);

        $this->assertDatabaseCount('users', 5);
    }

    // 1分経過後にログイン制限が解除される
    public function test_login_rate_limit_resets_after_one_minute(): void
    {
        $credentials = [
            'email' => 'reset@example.com',
            'password' => 'wrongpassword',
        ];

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/login', $credentials)
                ->assertStatus(422);
        }

        // 回数制限を確認
        $this->postJson('/login', $credentials)
            ->assertStatus(429);

        // テスト上の時間を61秒進める
        $this->travel(61)->seconds();

        // 回数制限が解除され、認証処理が実行される
        $this->postJson('/login', $credentials)
            ->assertStatus(422);

        $this->travelBack();
    }

    // ログインと新規登録の回数制限が独立している
    public function test_login_and_registration_limits_are_independent(): void
    {
        $credentials = [
            'email' => 'independent@example.com',
            'password' => 'wrongpassword',
        ];

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/login', $credentials)
                ->assertStatus(422);
        }

        $this->postJson('/login', $credentials)
            ->assertStatus(429);

        // ログイン制限中でも新規登録は可能
        $this->postJson('/register', [
            'name' => 'Test User',
            'email' => 'newuser@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);
    }
}