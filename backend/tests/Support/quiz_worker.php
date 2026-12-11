<?php

use Illuminate\Contracts\Console\Kernel as ConsoleKernel;
use Illuminate\Contracts\Http\Kernel as HttpKernel;
use Illuminate\Http\Request;

require __DIR__.'/../../vendor/autoload.php';

try {
    // Laravelを起動
    $app = require __DIR__.'/../../bootstrap/app.php';

    $app->make(ConsoleKernel::class)->bootstrap();

    // テスト環境の安全確認
    if (! $app->environment('testing')) {
        throw new RuntimeException('Unsafe application environment.');
    }

    $db = $app['db']->connection();

    if (
        $db->getDriverName() !== 'pgsql'
        || $db->getDatabaseName() !== 'elephant_testing'
        || $db->getConfig('host') !== 'db'
        || (string) $db->getConfig('port') !== '5432'
    ) {
        throw new RuntimeException('Unsafe database configuration.');
    }

    $database = $db->selectOne(
        'SELECT current_database() AS database'
    );

    if ($database->database !== 'elephant_testing') {
        throw new RuntimeException('Unsafe database connection.');
    }

    // 親プロセスから受け取った実行情報
    $input = json_decode(
        stream_get_contents(STDIN),
        true,
        512,
        JSON_THROW_ON_ERROR
    );

    // PostgreSQL上でWorkerを識別する
    $db->selectOne(
        "SELECT set_config('application_name', ?, false)",
        [$input['worker_name']]
    );

    // 無限待機を防止
    $db->statement("SET lock_timeout = '10s'");
    $db->statement("SET statement_timeout = '15s'");

    // HTTPリクエストを作成
    $request = Request::create(
        $input['uri'],
        'POST',
        [],
        [],
        [],
        [
            'HTTP_ACCEPT' => 'application/json',
            'CONTENT_TYPE' => 'application/json',
            'HTTP_AUTHORIZATION' => 'Bearer '.$input['token'],
        ],
        json_encode(
            $input['payload'],
            JSON_THROW_ON_ERROR
        )
    );

    // LaravelのHTTP Kernelを通してAPIを実行
    $kernel = $app->make(HttpKernel::class);

    $response = $kernel->handle($request);

    $kernel->terminate($request, $response);

    // 実行結果を親プロセスに返す
    echo json_encode([
        'status' => $response->getStatusCode(),
        'body' => json_decode(
            $response->getContent(),
            true
        ),
    ], JSON_THROW_ON_ERROR);

    exit(0);

} catch (Throwable $exception) {
    fwrite(
        STDERR,
        $exception::class.': '
        .$exception->getMessage()
        .PHP_EOL
    );

    exit(1);
}
