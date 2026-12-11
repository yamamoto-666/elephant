<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Question extends Model
{
    protected $fillable = [
        'lesson_id',
        'question_text',
        'question_type',
        'explanation',
        'order_number',
    ];

    public function lesson(): BelongsTo
    {
        return $this->belongsTo(Lesson::class);
    }

    public function answers(): HasMany
    {
        return $this->hasMany(Answer::class);
    }

    // 正解の選択肢のみ取得する
    public function correctAnswers(): HasMany
    {
        return $this->hasMany(Answer::class)
            ->where('is_correct', true);
    }

    public function questionBookmarks(): HasMany
    {
        return $this->hasMany(QuestionBookmark::class);
    }

    // このもんだが出題された問題
    public function quizResults(): BelongsToMany
    {
        return $this->belongsToMany(
            QuizResult::class,
            'quiz_result_questions',
            'question_id',
            'quiz_result_id',
        );
    }
}
