<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DatabaseConnectionTest extends TestCase
{
    public function test_database_connection_is_safe(): void
    {
        $connection = config('database.default');

        if ($connection === 'sqlite') {
            $this->assertSame(
                ':memory:',
                config('database.connections.sqlite.database')
            );

            return;
        }

        $this->assertSame('pgsql', $connection);

        $this->assertSame(
            'elephant_testing',
            config('database.connections.pgsql.database')
        );

        $database = DB::selectOne(
            'SELECT current_database() AS database'
        );

        $this->assertSame(
            'elephant_testing',
            $database->database
        );
    }
}
