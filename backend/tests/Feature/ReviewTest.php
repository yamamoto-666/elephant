<?php

namespace Tests\Feature;

use App\Models\Answer;
use App\Models\Course;
use App\Models\Lesson;
use App\Models\Question;
use App\Models\QuizResult;
use App\Models\Unit;
use App\Models\User;
use App\Models\UserAnswer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReviewTest extends TestCase
{
    use RefreshDatabase;

    // ==========================================
    // テストデータ作成用の共通メソッド
    // ==========================================

    private function createQuestion(): Question
    {
        $course = Course::create([
            'title' => 'Daily English',
            'difficulty' => 'beginner',
        ]);

        $unit = Unit::create([
            'course_id' => $course->id,
            'title' => 'Greetings',
            'order_number' => 1,
        ]);

        $lesson = Lesson::create([
            'unit_id' => $unit->id,
            'title' => 'Hello',
            'order_number' => 1,
        ]);

        return Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What is the correct greeting?',
            'question_type' => 'multiple_choice',
            'explanation' => 'Hello is a greeting.',
            'order_number' => 1,
        ]);
    }

    private function createUserAnswer(
        User $user,
        Question $question,
        bool $isCorrect,
        string $answeredAt,
        string $status = 'completed'
    ): UserAnswer {
        $quizResult = QuizResult::factory()->create([
            'user_id' => $user->id,
            'lesson_id' => $question->lesson_id,
            'status' => $status,
            'total_questions' => 1,
            'correct_count' => $isCorrect ? 1 : 0,
            'wrong_count' => $isCorrect ? 0 : 1,
            'score' => $status === 'completed' && $isCorrect ? 100 : 0,
            'started_at' => $answeredAt,
            'completed_at' => $status === 'completed'
                ? $answeredAt
                : null,
            'xp_earned' => 0,
            'xp_awarded_at' => null,
        ]);

        $answer = Answer::create([
            'question_id' => $question->id,
            'answer_text' => $isCorrect ? 'Hello' : 'Goodbye',
            'is_correct' => $isCorrect,
        ]);

        $userAnswer = new UserAnswer;

        $userAnswer->user()->associate($user);
        $userAnswer->quizResult()->associate($quizResult);
        $userAnswer->question()->associate($question);
        $userAnswer->answer()->associate($answer);

        $userAnswer->is_correct = $isCorrect;
        $userAnswer->answered_at = $answeredAt;

        $userAnswer->save();

        return $userAnswer;
    }

    // ==========================================
    // 1. 未ログインユーザーのアクセス拒否
    // ==========================================

    public function test_guest_cannot_access_reviews(): void
    {
        $this->getJson('/api/reviews/questions')
            ->assertUnauthorized();
    }

    // ==========================================
    // 2. ログインユーザーのアクセス成功
    // ==========================================

    public function test_authenticated_user_can_access_reviews(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/questions')
            ->assertOk()
            ->assertJsonStructure([
                'wrong_answers',
            ]);
    }

    // ==========================================
    // 3. 回答履歴が存在しない場合
    // ==========================================

    public function test_reviews_returns_empty_when_no_answers_exist(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/questions')
            ->assertOk()
            ->assertJsonPath('wrong_answers', []);
    }

    // ==========================================
    // 4. 不正解の問題を取得
    // ==========================================

    public function test_reviews_returns_wrong_answers(): void
    {
        $user = User::factory()->create();
        $question = $this->createQuestion();

        $this->createUserAnswer(
            $user,
            $question,
            false,
            '2026-12-01 10:00:00'
        );

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/questions')
            ->assertOk()
            ->assertJsonCount(1, 'wrong_answers')
            ->assertJsonPath(
                'wrong_answers.0.question_id',
                $question->id
            )
            ->assertJsonPath(
                'wrong_answers.0.is_correct',
                false
            )
            ->assertJsonPath(
                'wrong_answers.0.question.lesson.id',
                $question->lesson_id
            );
    }

    // ==========================================
    // 5. 正解した問題は除外
    // ==========================================

    public function test_reviews_excludes_correct_answers(): void
    {
        $user = User::factory()->create();
        $question = $this->createQuestion();

        $this->createUserAnswer(
            $user,
            $question,
            true,
            '2026-12-01 10:00:00'
        );

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/questions')
            ->assertOk()
            ->assertJsonCount(0, 'wrong_answers');
    }

    // ==========================================
    // 6. 同じ問題の重複排除
    // ==========================================

    public function test_reviews_does_not_duplicate_questions(): void
    {
        $user = User::factory()->create();
        $question = $this->createQuestion();

        $this->createUserAnswer(
            $user,
            $question,
            false,
            '2026-12-01 10:00:00'
        );

        $latestAnswer = $this->createUserAnswer(
            $user,
            $question,
            false,
            '2026-12-02 10:00:00'
        );

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/questions')
            ->assertOk()
            ->assertJsonCount(1, 'wrong_answers')
            ->assertJsonPath(
                'wrong_answers.0.id',
                $latestAnswer->id
            );
    }

    // ==========================================
    // 7. 最新の回答が正解なら除外
    // ==========================================

    public function test_reviews_excludes_questions_corrected_later(): void
    {
        $user = User::factory()->create();
        $question = $this->createQuestion();

        $this->createUserAnswer(
            $user,
            $question,
            false,
            '2026-12-01 10:00:00'
        );

        $this->createUserAnswer(
            $user,
            $question,
            true,
            '2026-12-02 10:00:00'
        );

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/questions')
            ->assertOk()
            ->assertJsonCount(0, 'wrong_answers');
    }

    // ==========================================
    // 8. 最新の回答が不正解なら追加
    // ==========================================

    public function test_reviews_includes_questions_answered_incorrectly_later(): void
    {
        $user = User::factory()->create();
        $question = $this->createQuestion();

        $this->createUserAnswer(
            $user,
            $question,
            true,
            '2026-12-01 10:00:00'
        );

        $latestAnswer = $this->createUserAnswer(
            $user,
            $question,
            false,
            '2026-12-02 10:00:00'
        );

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/questions')
            ->assertOk()
            ->assertJsonCount(1, 'wrong_answers')
            ->assertJsonPath(
                'wrong_answers.0.id',
                $latestAnswer->id
            );
    }

    // ==========================================
    // 9. 他のユーザーの回答履歴を除外
    // ==========================================

    public function test_reviews_excludes_other_users_answers(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();
        $question = $this->createQuestion();

        $ownAnswer = $this->createUserAnswer(
            $user,
            $question,
            false,
            '2026-12-01 10:00:00'
        );

        $this->createUserAnswer(
            $otherUser,
            $question,
            true,
            '2026-12-02 10:00:00'
        );

        $this->createUserAnswer(
            $otherUser,
            $this->createQuestion(),
            false,
            '2026-12-03 10:00:00'
        );

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/questions')
            ->assertOk()
            ->assertJsonCount(1, 'wrong_answers')
            ->assertJsonPath(
                'wrong_answers.0.id',
                $ownAnswer->id
            )
            ->assertJsonPath(
                'wrong_answers.0.user_id',
                $user->id
            );
    }

    // ==========================================
    // 10. 未完了クイズの回答履歴を除外
    // ==========================================

    public function test_reviews_excludes_in_progress_quizzes(): void
    {
        $user = User::factory()->create();
        $question = $this->createQuestion();

        $completedAnswer = $this->createUserAnswer(
            $user,
            $question,
            false,
            '2026-12-01 10:00:00'
        );

        $this->createUserAnswer(
            $user,
            $question,
            true,
            '2026-12-02 10:00:00',
            'in_progress'
        );

        $this->createUserAnswer(
            $user,
            $this->createQuestion(),
            false,
            '2026-12-03 10:00:00',
            'in_progress'
        );

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/questions')
            ->assertOk()
            ->assertJsonCount(1, 'wrong_answers')
            ->assertJsonPath(
                'wrong_answers.0.id',
                $completedAnswer->id
            );
    }

    // ==========================================
    // 11. 回答日時が同じ場合の最新回答判定
    // ==========================================

    public function test_reviews_uses_latest_id_when_answered_at_is_same(): void
    {
        $user = User::factory()->create();
        $question = $this->createQuestion();

        $this->createUserAnswer(
            $user,
            $question,
            false,
            '2026-12-01 10:00:00'
        );

        $this->createUserAnswer(
            $user,
            $question,
            true,
            '2026-12-01 10:00:00'
        );

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/questions')
            ->assertOk()
            ->assertJsonCount(0, 'wrong_answers');
    }
}
