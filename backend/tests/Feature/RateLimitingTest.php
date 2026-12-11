<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class RateLimitingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // テスト間でリクエスト回数を共有しない
        config([
            'cache.default' => 'array',
            'cache.limiter' => 'array',
        ]);

        Cache::store('array')->flush();
    }

    // 1. ゲストは60回までアクセスできる
    public function test_guest_can_access_within_rate_limit(): void
    {
        for ($i = 0; $i < 60; $i++) {
            $this->getJson('/api/courses')
                ->assertOk();
        }
    }

    // 2. ゲストの61回目は拒否される
    public function test_guest_is_blocked_when_rate_limit_exceeded(): void
    {
        for ($i = 0; $i < 60; $i++) {
            $this->getJson('/api/courses')
                ->assertOk();
        }

        $this->getJson('/api/courses')
            ->assertStatus(429);
    }

    // 3. ログイン済みユーザーは120回までアクセスできる
    public function test_authenticated_user_can_access_within_rate_limit(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum');

        for ($i = 0; $i < 120; $i++) {
            $this->getJson('/api/user')
                ->assertOk();
        }
    }

    // 4. ログイン済みユーザーの121回目は拒否される
    public function test_authenticated_user_is_blocked_when_rate_limit_exceeded(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum');

        for ($i = 0; $i < 120; $i++) {
            $this->getJson('/api/user')
                ->assertOk();
        }

        $this->getJson('/api/user')
            ->assertStatus(429);
    }

    // 5. 異なるユーザーは個別に制限される
    public function test_rate_limit_is_independent_for_each_user(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        $this->actingAs($userA, 'sanctum');

        for ($i = 0; $i < 120; $i++) {
            $this->getJson('/api/user')
                ->assertOk();
        }

        $this->getJson('/api/user')
            ->assertStatus(429);

        // ユーザーBには制限が適用されていない
        $this->actingAs($userB, 'sanctum')
            ->getJson('/api/user')
            ->assertOk();
    }

    // 6. 制限時間経過後は再びアクセスできる
    public function test_rate_limit_resets_after_decay_time(): void
    {
        for ($i = 0; $i < 60; $i++) {
            $this->getJson('/api/courses')
                ->assertOk();
        }

        $this->getJson('/api/courses')
            ->assertStatus(429);

        // テスト上の時間を61秒進める
        $this->travel(61)->seconds();

        try {
            $this->getJson('/api/courses')
                ->assertOk();
        } finally {
            $this->travelBack();
        }
    }
}
