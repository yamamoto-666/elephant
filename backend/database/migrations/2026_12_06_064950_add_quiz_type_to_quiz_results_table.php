<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('quiz_results', function (Blueprint $table) {
            $table->string('quiz_type', 20)
                ->default('normal');
        });

        // PostgreSQLの場合のみCHECK制約を追加
        if (DB::getDriverName() === 'pgsql') {
            DB::statement("
                ALTER TABLE quiz_results
                ADD CONSTRAINT quiz_results_quiz_type_check
                CHECK (quiz_type IN ('normal', 'review'))
            ");
        }
    }

    public function down(): void
    {
        // PostgreSQLの場合のみCHECK制約を削除
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('
                ALTER TABLE quiz_results
                DROP CONSTRAINT IF EXISTS quiz_results_quiz_type_check
            ');
        }

        Schema::table('quiz_results', function (Blueprint $table) {
            $table->dropColumn('quiz_type');
        });
    }
};
