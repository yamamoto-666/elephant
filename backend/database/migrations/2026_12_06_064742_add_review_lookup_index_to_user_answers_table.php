<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::statement('
            CREATE INDEX user_answers_review_lookup_index
            ON user_answers (
                user_id,
                question_id,
                answered_at DESC,
                id DESC
            )
        ');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::statement('
            DROP INDEX IF EXISTS user_answers_review_lookup_index
        ');
    }
};
