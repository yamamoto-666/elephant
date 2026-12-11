<?php

namespace Tests\Unit;

use App\Models\QuizResult;
use PHPUnit\Framework\TestCase;

class QuizResultTest extends TestCase
{
    // デフォルト値は通常クイズ
    public function test_quiz_type_defaults_to_normal(): void
    {
        $quizResult = new QuizResult;

        $this->assertSame(
            QuizResult::TYPE_NORMAL,
            $quizResult->quiz_type
        );
    }

    // 通常クイズを正しく判定
    public function test_quiz_result_identifies_normal_quiz(): void
    {
        $quizResult = new QuizResult;

        $this->assertTrue($quizResult->isNormal());
        $this->assertFalse($quizResult->isReview());
    }

    // 復習クイズを正しく判定
    public function test_quiz_result_identifies_review_quiz(): void
    {
        $quizResult = new QuizResult;

        $quizResult->quiz_type = QuizResult::TYPE_REVIEW;

        $this->assertFalse($quizResult->isNormal());
        $this->assertTrue($quizResult->isReview());
    }

    // quiz_typeの一括代入を許可しない
    public function test_quiz_type_is_not_mass_assignable(): void
    {
        $quizResult = new QuizResult;

        $this->assertFalse(
            $quizResult->isFillable('quiz_type')
        );
    }
}
