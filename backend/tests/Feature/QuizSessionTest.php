<?php

namespace Tests\Feature;

use App\Models\Answer;
use App\Models\Course;
use App\Models\Lesson;
use App\Models\Question;
use App\Models\QuizResult;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class QuizSessionTest extends TestCase
{
    use RefreshDatabase;

    // ==========================================
    // 共通処理：レッスンの作成
    // ==========================================
    private function createLesson(): Lesson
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

        return Lesson::create([
            'unit_id' => $unit->id,
            'title' => 'Hello',
            'order_number' => 1,
        ]);
    }

    // ==========================================
    // 共通処理：クイズの作成
    // ==========================================
    private function createQuiz(
        User $user,
        Lesson $lesson,
        string $status = 'in_progress',
        int $totalQuestions = 3,
        string $quizType = QuizResult::TYPE_NORMAL
    ): QuizResult {
        $quizResult = new QuizResult;

        $quizResult->user_id = $user->id;
        $quizResult->lesson_id = $lesson->id;
        $quizResult->status = $status;
        $quizResult->total_questions = $totalQuestions;
        $quizResult->quiz_type = $quizType;

        $quizResult->save();

        return $quizResult;
    }

    // ==========================================
    // 共通処理：問題と選択肢の作成
    // ==========================================
    private function createQuestion(
        Lesson $lesson,
        int $orderNumber,
        bool $isCorrect = true
    ): array {
        $question = Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => "Question {$orderNumber}",
            'question_type' => 'multiple_choice',
            'order_number' => $orderNumber,
        ]);

        $answer = new Answer;

        $answer->question_id = $question->id;
        $answer->answer_text = "Answer {$orderNumber}";
        $answer->is_correct = $isCorrect;

        $answer->save();

        return [$question, $answer];
    }

    // ==========================================
    // 1. 未ログインユーザーは取得できない
    // ==========================================
    public function test_guest_cannot_access_quiz_session(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $quiz = $this->createQuiz($user, $lesson);

        $this->getJson(
            "/api/quiz-results/{$quiz->id}/session"
        )->assertUnauthorized();
    }

    // ==========================================
    // 2. 他人のクイズは取得できない
    // ==========================================
    public function test_user_cannot_access_another_users_quiz_session(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();

        $lesson = $this->createLesson();
        $quiz = $this->createQuiz($owner, $lesson);

        $this->actingAs($otherUser, 'sanctum')
            ->getJson("/api/quiz-results/{$quiz->id}/session")
            ->assertForbidden();
    }

    // ==========================================
    // 3. 存在しないクイズは取得できない
    // ==========================================
    public function test_quiz_session_not_found(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/quiz-results/999999/session')
            ->assertNotFound();
    }

    // ==========================================
    // 4. 完了済みクイズは取得できない
    // ==========================================
    public function test_cannot_access_completed_quiz_session(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $quiz = $this->createQuiz(
            $user,
            $lesson,
            'completed'
        );

        $this->actingAs($user, 'sanctum')
            ->getJson("/api/quiz-results/{$quiz->id}/session")
            ->assertUnprocessable();
    }

    // ==========================================
    // 5. 進行中のクイズを取得できる
    // ==========================================
    public function test_user_can_access_own_quiz_session(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $quiz = $this->createQuiz($user, $lesson);

        $this->actingAs($user, 'sanctum')
            ->getJson("/api/quiz-results/{$quiz->id}/session")
            ->assertOk()
            ->assertJsonPath('quiz_result_id', $quiz->id)
            ->assertJsonPath('lesson_id', $lesson->id)
            ->assertJsonPath('quiz_type', 'normal')
            ->assertJsonPath('status', 'in_progress')
            ->assertJsonPath('total_questions', 3);
    }

    // ==========================================
    // 6. 未回答の場合は回答数が0になる
    // ==========================================
    public function test_quiz_session_returns_zero_when_unanswered(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $quiz = $this->createQuiz($user, $lesson);

        $this->actingAs($user, 'sanctum')
            ->getJson("/api/quiz-results/{$quiz->id}/session")
            ->assertOk()
            ->assertJsonPath('answered_count', 0)
            ->assertJsonPath('correct_count', 0)
            ->assertJsonPath('wrong_count', 0)
            ->assertJsonCount(0, 'user_answers');
    }

    // ==========================================
    // 7. 保存済みの回答を取得できる
    // ==========================================
    public function test_quiz_session_returns_saved_answers(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        [$question, $answer] = $this->createQuestion(
            $lesson,
            1
        );

        $quiz = $this->createQuiz($user, $lesson);

        // 問題に回答する
        $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/quiz-results/{$quiz->id}/answers",
                [
                    'question_id' => $question->id,
                    'answer_id' => $answer->id,
                ]
            )
            ->assertCreated();

        // 保存した回答を取得する
        $this->getJson(
            "/api/quiz-results/{$quiz->id}/session"
        )
            ->assertOk()
            ->assertJsonPath('answered_count', 1)
            ->assertJsonCount(1, 'user_answers')
            ->assertJsonPath(
                'user_answers.0.question_id',
                $question->id
            )
            ->assertJsonPath(
                'user_answers.0.answer_id',
                $answer->id
            )
            ->assertJsonPath(
                'user_answers.0.is_correct',
                true
            );
    }

    // ==========================================
    // 8. 正解数と不正解数を正しく集計する
    // ==========================================
    public function test_quiz_session_calculates_answer_counts(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        [$question1, $answer1] = $this->createQuestion(
            $lesson,
            1,
            true
        );

        [$question2, $answer2] = $this->createQuestion(
            $lesson,
            2,
            false
        );

        $this->createQuestion($lesson, 3);

        $quiz = $this->createQuiz($user, $lesson);

        $this->actingAs($user, 'sanctum');

        // 1問目は正解
        $this->postJson(
            "/api/quiz-results/{$quiz->id}/answers",
            [
                'question_id' => $question1->id,
                'answer_id' => $answer1->id,
            ]
        )->assertCreated();

        // 2問目は不正解
        $this->postJson(
            "/api/quiz-results/{$quiz->id}/answers",
            [
                'question_id' => $question2->id,
                'answer_id' => $answer2->id,
            ]
        )->assertCreated();

        // 3問目は未回答
        $this->getJson(
            "/api/quiz-results/{$quiz->id}/session"
        )
            ->assertOk()
            ->assertJsonPath('total_questions', 3)
            ->assertJsonPath('answered_count', 2)
            ->assertJsonPath('correct_count', 1)
            ->assertJsonPath('wrong_count', 1)
            ->assertJsonCount(2, 'user_answers');
    }

    // ==========================================
    // 9. 復習クイズのセッションを取得できる
    // ==========================================
    public function test_user_can_access_review_quiz_session(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $quiz = $this->createQuiz(
            $user,
            $lesson,
            'in_progress',
            1,
            QuizResult::TYPE_REVIEW
        );

        $this->actingAs($user, 'sanctum')
            ->getJson("/api/quiz-results/{$quiz->id}/session")
            ->assertOk()
            ->assertJsonPath('quiz_result_id', $quiz->id)
            ->assertJsonPath('quiz_type', 'review')
            ->assertJsonPath('status', 'in_progress')
            ->assertJsonPath('total_questions', 1);
    }
}
