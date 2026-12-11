<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class QuizResult extends Model
{
    use HasFactory;

    // クイズの種類
    public const TYPE_NORMAL = 'normal';

    public const TYPE_REVIEW = 'review';

    // デフォルト値
    protected $attributes = [
        'quiz_type' => self::TYPE_NORMAL,
    ];

    protected $fillable = [
        'status',
        'total_questions',
    ];

    // 通常クイズの判定
    public function isNormal(): bool
    {
        return $this->quiz_type === self::TYPE_NORMAL;
    }

    // 復習クイズの判定
    public function isReview(): bool
    {
        return $this->quiz_type === self::TYPE_REVIEW;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function lesson(): BelongsTo
    {
        return $this->belongsTo(Lesson::class);
    }

    public function userAnswers(): HasMany
    {
        return $this->hasMany(UserAnswer::class);
    }

    // クイズ開始時に固定された出題された問題
    public function questions(): BelongsToMany
    {
        return $this->belongsToMany(
            Question::class,
            'quiz_result_questions',
            'quiz_result_id',
            'question_id'
        );
    }

    protected function casts(): array
    {
        return [
            'total_questions' => 'integer',
            'correct_count' => 'integer',
            'wrong_count' => 'integer',
            'score' => 'integer',
            'xp_earned' => 'integer',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
            'xp_awarded_at' => 'datetime',
        ];
    }
}
