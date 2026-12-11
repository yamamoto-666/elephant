
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quiz_result_questions', function (Blueprint $table) {
            $table->unsignedBigInteger('quiz_result_id');
            $table->unsignedBigInteger('question_id');

            $table->foreign('quiz_result_id')
                ->references('id')
                ->on('quiz_results')
                ->cascadeOnDelete();

            $table->foreign('question_id')
                ->references('id')
                ->on('questions')
                ->restrictOnDelete();

            $table->primary([
                'quiz_result_id',
                'question_id',
            ]);

            $table->index('question_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quiz_result_questions');
    }
};
