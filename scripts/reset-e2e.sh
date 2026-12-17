#!/usr/bin/env bash

set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

if [[ ! -f .env.e2e ]]; then
  echo "ERROR: .env.e2e was not found."
  exit 1
fi

COMPOSE=(
  docker compose
  --project-name elephant-e2e
  --env-file .env.e2e
  -f compose.e2e.yaml
)

echo "Target: elephant_e2e"
echo "All data in the E2E database will be reset."
echo "The normal development database must not be affected."

read -r -p "Type elephant_e2e to continue: " CONFIRM

if [[ "$CONFIRM" != "elephant_e2e" ]]; then
  echo "Reset cancelled."
  exit 1
fi

echo "Starting E2E database..."

"${COMPOSE[@]}" up -d --wait db

echo "Stopping E2E application services..."

"${COMPOSE[@]}" stop frontend backend

echo "Checking database safety..."

"${COMPOSE[@]}" run --rm --no-deps -T backend php <<'PHP'
<?php

require '/var/www/html/vendor/autoload.php';

$app = require '/var/www/html/bootstrap/app.php';

$app->make(
    Illuminate\Contracts\Console\Kernel::class
)->bootstrap();

$db = Illuminate\Support\Facades\DB::connection();

if (
    config('database.default') !== 'pgsql'
    || $db->getDriverName() !== 'pgsql'
    || $db->getDatabaseName() !== 'elephant_e2e'
    || $db->getConfig('username') !== 'elephant_e2e'
    || $db->getConfig('host') !== 'db'
    || (string) $db->getConfig('port') !== '5432'
    || config('app.url') !== 'http://127.0.0.1:8001'
) {
    throw new RuntimeException(
        'Unsafe E2E database configuration.'
    );
}

$identity = $db->selectOne(
    'SELECT current_database() AS database, current_user AS username'
);

if (
    $identity->database !== 'elephant_e2e'
    || $identity->username !== 'elephant_e2e'
) {
    throw new RuntimeException(
        'Unsafe actual database connection.'
    );
}

if (
    Illuminate\Support\Facades\Schema::hasTable('users')
    && $db->table('users')
        ->where(function ($query) {
            $query->whereNull('email')
                ->orWhere('email', 'not like', 'e2e-%@example.com');
        })
        ->exists()
) {
    throw new RuntimeException(
        'Non-E2E users found. Reset aborted.'
    );
}

echo "Database safety checks passed.\n";

echo "Resetting E2E database...\n";

$exitCode = Illuminate\Support\Facades\Artisan::call(
    'migrate:fresh',
    [
        '--database' => 'pgsql',
        '--force' => true,
    ]
);

echo Illuminate\Support\Facades\Artisan::output();

if ($exitCode !== 0) {
    throw new RuntimeException('Migration failed.');
}

echo "Seeding learning content...\n";

$exitCode = Illuminate\Support\Facades\Artisan::call(
    'db:seed',
    [
        '--class' => 'LearningContentSeeder',
        '--database' => 'pgsql',
        '--force' => true,
    ]
);

echo Illuminate\Support\Facades\Artisan::output();

if ($exitCode !== 0) {
    throw new RuntimeException('Seeding failed.');
}

$expected = [
    'users' => 0,
    'courses' => 1,
    'units' => 2,
    'lessons' => 6,
    'questions' => 30,
    'answers' => 120,
    'quiz_results' => 0,
    'user_answers' => 0,
    'sessions' => 0,
];

foreach ($expected as $table => $count) {
    $actual = $db->table($table)->count();

    echo "{$table}: {$actual}\n";

    if ($actual !== $count) {
        throw new RuntimeException(
            "Unexpected row count for {$table}."
        );
    }
}

echo "E2E database verification passed.\n";
PHP

echo "Restarting E2E application services..."

"${COMPOSE[@]}" up -d backend frontend

echo "E2E database reset completed."
