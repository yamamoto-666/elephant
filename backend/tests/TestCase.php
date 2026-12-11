<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use RuntimeException;

abstract class TestCase extends BaseTestCase
{
    public function createApplication()
    {
        // Laravelアプリケーションを初期化
        $app = parent::createApplication();

        // テスト環境であることを確認
        if (! $app->environment('testing')) {
            throw new RuntimeException(
                'Tests must run in the testing environment.'
            );
        }

        // 使用するDB接続を取得
        $connection = $app['config']->get('database.default');

        // SQLiteの場合
        if ($connection === 'sqlite') {
            $database = $app['db']
                ->connection()
                ->getDatabaseName();

            if ($database !== ':memory:') {
                throw new RuntimeException(
                    'SQLite tests must use an in-memory database.'
                );
            }

            return $app;
        }

        // PostgreSQLの場合
        if ($connection === 'pgsql') {
            $db = $app['db']->connection();

            // 接続設定を確認
            if (
                $db->getDatabaseName() !== 'elephant_testing'
                || $db->getConfig('host') !== 'db'
                || (string) $db->getConfig('port') !== '5432'
            ) {
                throw new RuntimeException(
                    'Unsafe PostgreSQL database configuration.'
                );
            }

            // 実際の接続先を確認
            $database = $db->selectOne(
                'SELECT current_database() AS database'
            );

            if ($database->database !== 'elephant_testing') {
                throw new RuntimeException(
                    'PostgreSQL tests must use elephant_testing.'
                );
            }

            return $app;
        }

        // その他のDB接続は禁止
        throw new RuntimeException(
            'Unsupported test database connection: '.$connection
        );
    }
}
