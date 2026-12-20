<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Route;
use RuntimeException;
use Tests\TestCase;

class ApiErrorResponseTest extends TestCase
{
    public function test_unexpected_api_error_is_reported_without_exposing_details(): void
    {
        config(['app.debug' => false]);
        Exceptions::fake();
        $exception = new RuntimeException('internal-test-detail');
        Route::get('/api/test-error', fn () => throw $exception);

        $this->get('/api/test-error')
            ->assertInternalServerError()
            ->assertExactJson(['message' => 'Server Error']);

        Exceptions::assertReported(fn (RuntimeException $reported) => $reported === $exception);
    }

    public function test_guest_api_request_without_accept_header_returns_json_instead_of_redirecting(): void
    {
        config(['app.debug' => false, 'session.driver' => 'array', 'cache.default' => 'array']);

        $this->get('/api/user')
            ->assertUnauthorized()
            ->assertJsonStructure(['message'])
            ->assertJsonMissingPath('trace');
    }
}
