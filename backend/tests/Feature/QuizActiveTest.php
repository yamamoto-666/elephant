<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\Lesson;
use App\Models\Question;
use App\Models\QuizResult;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class QuizActiveTest extends TestCase
{
    use RefreshDatabase;

    // ==========================================
    // 共通処理：レッスンを作成
    // ==========================================
    private function createLesson(
        string $title = 'Hello'
    ): Lesson {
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
            'title' => $title,
            'order_number' => 1,
        ]);
    }

    // ==========================================
    // 共通処理：クイズを作成
    // ==========================================
    private function createQuiz(
        User $user,
        Lesson $lesson,
        string $status = 'in_progress',
        string $quizType = QuizResult::TYPE_NORMAL
    ): QuizResult {
        $quiz = new QuizResult;

        $quiz->user_id = $user->id;
        $quiz->lesson_id = $lesson->id;
        $quiz->status = $status;
        $quiz->quiz_type = $quizType;
        $quiz->total_questions = 3;

        $quiz->save();

        return $quiz;
    }

    // ==========================================
    // 1. 未ログインユーザーは取得できない
    // ==========================================
    public function test_guest_cannot_access_active_quiz(): void
    {
        $lesson = $this->createLesson();

        $this->getJson(
            "/api/lessons/{$lesson->id}/quiz/active"
        )->assertUnauthorized();
    }

    // ==========================================
    // 2. 存在しないレッスンは取得できない
    // ==========================================
    public function test_active_quiz_lesson_not_found(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/lessons/999999/quiz/active')
            ->assertNotFound();
    }

    // ==========================================
    // 3. 自分の進行中のクイズを取得できる
    // ==========================================
    public function test_user_can_get_active_quiz(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $quiz = $this->createQuiz($user, $lesson);

        $this->actingAs($user, 'sanctum')
            ->getJson(
                "/api/lessons/{$lesson->id}/quiz/active"
            )
            ->assertOk()
            ->assertExactJson([
                'quiz_result_id' => $quiz->id,
            ]);
    }

    // ==========================================
    // 4. 進行中のクイズが存在しない
    // ==========================================
    public function test_active_quiz_returns_null_when_empty(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $this->actingAs($user, 'sanctum')
            ->getJson(
                "/api/lessons/{$lesson->id}/quiz/active"
            )
            ->assertOk()
            ->assertExactJson([
                'quiz_result_id' => null,
            ]);
    }

    // ==========================================
    // 5. 他人のクイズを除外する
    // ==========================================
    public function test_active_quiz_excludes_other_users(): void
    {
        $owner = User::factory()->create();
        $user = User::factory()->create();

        $lesson = $this->createLesson();

        $this->createQuiz($owner, $lesson);

        $this->actingAs($user, 'sanctum')
            ->getJson(
                "/api/lessons/{$lesson->id}/quiz/active"
            )
            ->assertOk()
            ->assertExactJson([
                'quiz_result_id' => null,
            ]);
    }

    // ==========================================
    // 6. 完了済みクイズを除外する
    // ==========================================
    public function test_active_quiz_excludes_completed_quizzes(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $this->createQuiz(
            $user,
            $lesson,
            'completed'
        );

        $this->actingAs($user, 'sanctum')
            ->getJson(
                "/api/lessons/{$lesson->id}/quiz/active"
            )
            ->assertOk()
            ->assertExactJson([
                'quiz_result_id' => null,
            ]);
    }

    // ==========================================
    // 7. 復習クイズを除外する
    // ==========================================
    public function test_active_quiz_excludes_review_quizzes(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $this->createQuiz(
            $user,
            $lesson,
            'in_progress',
            QuizResult::TYPE_REVIEW
        );

        $this->actingAs($user, 'sanctum')
            ->getJson(
                "/api/lessons/{$lesson->id}/quiz/active"
            )
            ->assertOk()
            ->assertExactJson([
                'quiz_result_id' => null,
            ]);
    }

    // ==========================================
    // 8. 別のレッスンのクイズを除外する
    // ==========================================
    public function test_active_quiz_excludes_other_lessons(): void
    {
        $user = User::factory()->create();

        $lesson = $this->createLesson('Hello');

        $otherLesson = $this->createLesson('Thank you');

        $this->createQuiz($user, $otherLesson);

        $this->actingAs($user, 'sanctum')
            ->getJson(
                "/api/lessons/{$lesson->id}/quiz/active"
            )
            ->assertOk()
            ->assertExactJson([
                'quiz_result_id' => null,
            ]);
    }

    // ==========================================
    // 9. 最もIDが大きい進行中クイズを取得する
    // ==========================================
    public function test_active_quiz_returns_latest_quiz(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $this->createQuiz($user, $lesson);

        $latestQuiz = $this->createQuiz($user, $lesson);

        $this->actingAs($user, 'sanctum')
            ->getJson(
                "/api/lessons/{$lesson->id}/quiz/active"
            )
            ->assertOk()
            ->assertExactJson([
                'quiz_result_id' => $latestQuiz->id,
            ]);
    }

    // テスト用の問題を作成
    private function createQuestion(Lesson $lesson): Question
    {
        return Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What does Hello mean?',
            'question_type' => 'multiple_choice',
            'order_number' => 1,
        ]);
    }

    // 進行中の通常クイズがあれば再利用する
    public function test_start_quiz_reuses_existing_active_quiz(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $this->createQuestion($lesson);

        // 最初のクイズ開始
        $firstResponse = $this->actingAs($user, 'sanctum')
            ->postJson("/api/lessons/{$lesson->id}/quiz/start");

        $firstResponse->assertCreated();

        $quizResultId = $firstResponse->json('quiz_result_id');

        // 同じレッスンで再度クイズを開始
        $secondResponse = $this->postJson(
            "/api/lessons/{$lesson->id}/quiz/start"
        );

        // 既存クイズのIDが返される
        $secondResponse
            ->assertOk()
            ->assertJsonPath('quiz_result_id', $quizResultId);

        // クイズが重複作成されていない
        $this->assertDatabaseCount('quiz_results', 1);
    }

    // 完了済みクイズは再利用しない
    public function test_start_quiz_creates_new_quiz_after_completion(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $this->createQuestion($lesson);

        // 完了済みのクイズを作成
        $completedQuiz = $this->createQuiz(
            $user,
            $lesson,
            'completed'
        );

        $response = $this->actingAs($user, 'sanctum')
            ->postJson("/api/lessons/{$lesson->id}/quiz/start");

        $response->assertCreated();

        // 異なるIDのクイズが作成されている
        $this->assertNotEquals(
            $completedQuiz->id,
            $response->json('quiz_result_id')
        );

        $this->assertDatabaseCount('quiz_results', 2);

        $this->assertDatabaseHas('quiz_results', [
            'id' => $response->json('quiz_result_id'),
            'status' => 'in_progress',
            'quiz_type' => QuizResult::TYPE_NORMAL,
        ]);
    }

    // 復習クイズは通常クイズ開始時に再利用しない
    public function test_start_quiz_does_not_reuse_review_quiz(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $this->createQuestion($lesson);

        // 進行中の復習クイズを作成
        $reviewQuiz = $this->createQuiz(
            $user,
            $lesson,
            'in_progress',
            QuizResult::TYPE_REVIEW
        );

        $response = $this->actingAs($user, 'sanctum')
            ->postJson("/api/lessons/{$lesson->id}/quiz/start");

        $response->assertCreated();

        // 復習クイズとは異なるID
        $this->assertNotEquals(
            $reviewQuiz->id,
            $response->json('quiz_result_id')
        );

        $this->assertDatabaseCount('quiz_results', 2);

        $this->assertDatabaseHas('quiz_results', [
            'id' => $response->json('quiz_result_id'),
            'quiz_type' => QuizResult::TYPE_NORMAL,
            'status' => 'in_progress',
        ]);
    }
}
