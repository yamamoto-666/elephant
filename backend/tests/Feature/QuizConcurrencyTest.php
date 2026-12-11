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
use Illuminate\Support\Facades\DB;
use Symfony\Component\Process\Process;
use Tests\TestCase;

class QuizConcurrencyTest extends TestCase
{
    private ?User $user = null;

    private ?Course $course = null;

    private ?Unit $unit = null;

    private ?Lesson $lesson = null;

    private ?Question $question = null;

    private ?Answer $answer = null;

    protected function setUp(): void
    {
        parent::setUp();

        // SQLiteでは実行しない
        if (config('database.default') !== 'pgsql') {
            $this->markTestSkipped(
                'Concurrency tests require PostgreSQL.'
            );
        }

        // RefreshDatabaseは使用しない
        // 別プロセスからデータを参照できるようにする
        $this->artisan('migrate', [
            '--force' => true,
        ])->assertExitCode(0);

        $this->createFixtures();
    }

    // ==========================================
    // テストデータの作成
    // ==========================================

    private function createFixtures(): void
    {
        $this->user = User::factory()->create([
            'xp' => 0,
            'level' => 1,
        ]);

        $this->course = Course::create([
            'title' => 'Concurrency Test '.uniqid(),
            'difficulty' => 'beginner',
        ]);

        $this->unit = Unit::create([
            'course_id' => $this->course->id,
            'title' => 'Concurrency Unit',
            'order_number' => 1,
        ]);

        $this->lesson = Lesson::create([
            'unit_id' => $this->unit->id,
            'title' => 'Concurrency Lesson',
            'order_number' => 1,
        ]);

        $this->question = Question::create([
            'lesson_id' => $this->lesson->id,
            'question_text' => 'What does Hello mean?',
            'question_type' => 'multiple_choice',
            'order_number' => 1,
        ]);

        $this->answer = Answer::create([
            'question_id' => $this->question->id,
            'answer_text' => 'こんにちは',
            'is_correct' => true,
        ]);
    }

    private function createQuiz(
        bool $answered = false
    ): QuizResult {
        $quiz = new QuizResult([
            'status' => 'in_progress',
            'total_questions' => 1,
        ]);

        $quiz->user()->associate($this->user);
        $quiz->lesson()->associate($this->lesson);
        $quiz->save();

        if ($answered) {
            $userAnswer = new UserAnswer;

            $userAnswer->user()->associate($this->user);
            $userAnswer->quizResult()->associate($quiz);
            $userAnswer->question()->associate($this->question);
            $userAnswer->answer()->associate($this->answer);

            $userAnswer->is_correct = true;
            $userAnswer->answered_at = now();
            $userAnswer->save();
        }

        return $quiz;
    }

    private function answerPayload(): array
    {
        return [
            'question_id' => $this->question->id,
            'answer_id' => $this->answer->id,
        ];
    }

    // ==========================================
    // Workerの作成
    // ==========================================

    private function createWorker(
        string $name,
        string $uri,
        array $payload = []
    ): Process {
        $token = $this->user
            ->createToken($name)
            ->plainTextToken;

        $process = new Process(
            [
                PHP_BINARY,
                base_path('tests/Support/quiz_worker.php'),
            ],
            base_path(),
            [
                'APP_ENV' => 'testing',
                'DB_CONNECTION' => 'pgsql',
                'DB_HOST' => 'db',
                'DB_PORT' => '5432',
                'DB_DATABASE' => 'elephant_testing',
                'DB_USERNAME' => 'elephant',
                'DB_PASSWORD' => (string) config(
                    'database.connections.pgsql.password'
                ),
                'DB_URL' => '',
                'CACHE_STORE' => 'array',
                'SESSION_DRIVER' => 'array',
                'QUEUE_CONNECTION' => 'sync',
                'MAIL_MAILER' => 'array',
            ]
        );

        $process->setTimeout(25);

        $process->setInput(
            json_encode([
                'worker_name' => $name,
                'uri' => $uri,
                'payload' => $payload,
                'token' => $token,
            ], JSON_THROW_ON_ERROR)
        );

        return $process;
    }

    // ==========================================
    // 実際のロック待機を確認
    // ==========================================

    private function waitForLock(
        string $name,
        Process $process
    ): void {
        $deadline = microtime(true) + 5;

        while (microtime(true) < $deadline) {
            if (! $process->isRunning()) {
                $this->fail(
                    'Worker exited before lock waiting: '
                    .$process->getOutput()
                    .$process->getErrorOutput()
                );
            }

            // PostgreSQLの統計キャッシュを更新
            DB::select('SELECT pg_stat_clear_snapshot()');

            $activity = DB::selectOne(
                "SELECT wait_event_type
                 FROM pg_stat_activity
                 WHERE application_name = ?
                   AND state = 'active'
                   AND wait_event_type = 'Lock'",
                [$name]
            );

            if ($activity !== null) {
                return;
            }

            usleep(20000);
        }

        $this->fail(
            "Worker {$name} did not enter lock waiting."
        );
    }

    // ==========================================
    // 2つのWorkerを並行実行
    // ==========================================

    private function runConcurrently(
        string $uriA,
        array $payloadA,
        string $uriB,
        array $payloadB
    ): array {
        $nameA = 'elephant_test_a_'.uniqid();
        $nameB = 'elephant_test_b_'.uniqid();

        // トークンはロック取得前に作成する
        $workerA = $this->createWorker(
            $nameA,
            $uriA,
            $payloadA
        );

        $workerB = $this->createWorker(
            $nameB,
            $uriB,
            $payloadB
        );

        try {
            DB::beginTransaction();

            try {
                // 親プロセスがユーザーをロック
                User::whereKey($this->user->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                // 独立した2つのPHPプロセスを起動
                $workerA->start();
                $workerB->start();

                // 両方が実際にロック待機することを確認
                $this->waitForLock($nameA, $workerA);
                $this->waitForLock($nameB, $workerB);

                // ロック解除
                DB::commit();

            } finally {
                if (DB::transactionLevel() > 0) {
                    DB::rollBack();
                }
            }

            $workerA->wait();
            $workerB->wait();

            $this->assertTrue(
                $workerA->isSuccessful(),
                $workerA->getErrorOutput()
            );

            $this->assertTrue(
                $workerB->isSuccessful(),
                $workerB->getErrorOutput()
            );

            return [
                json_decode(
                    $workerA->getOutput(),
                    true,
                    512,
                    JSON_THROW_ON_ERROR
                ),
                json_decode(
                    $workerB->getOutput(),
                    true,
                    512,
                    JSON_THROW_ON_ERROR
                ),
            ];

        } finally {
            if ($workerA->isRunning()) {
                $workerA->stop();
            }

            if ($workerB->isRunning()) {
                $workerB->stop();
            }
        }
    }

    // ==========================================
    // 1. 同じ問題への同時回答
    // ==========================================

    public function test_concurrent_answers_are_not_duplicated(): void
    {
        $quiz = $this->createQuiz();

        $uri = "/api/quiz-results/{$quiz->id}/answers";

        [$responseA, $responseB] = $this->runConcurrently(
            $uri,
            $this->answerPayload(),
            $uri,
            $this->answerPayload()
        );

        $statuses = [
            $responseA['status'],
            $responseB['status'],
        ];

        sort($statuses);

        $this->assertSame(
            [201, 409],
            $statuses
        );

        $this->assertSame(
            1,
            $quiz->userAnswers()->count()
        );

        $this->assertDatabaseHas('user_answers', [
            'quiz_result_id' => $quiz->id,
            'question_id' => $this->question->id,
            'is_correct' => true,
        ]);
    }

    // ==========================================
    // 2. 回答保存と終了処理の競合
    // ==========================================

    public function test_concurrent_answer_and_finish_are_consistent(): void
    {
        $quiz = $this->createQuiz();

        [$answerResponse, $finishResponse] =
            $this->runConcurrently(
                "/api/quiz-results/{$quiz->id}/answers",
                $this->answerPayload(),
                "/api/quiz-results/{$quiz->id}/finish",
                []
            );

        $this->assertSame(
            201,
            $answerResponse['status']
        );

        $this->assertContains(
            $finishResponse['status'],
            [200, 422]
        );

        $this->assertSame(
            1,
            $quiz->userAnswers()->count()
        );

        $quiz->refresh();
        $this->user->refresh();

        // 回答保存が先に完了した場合
        if ($finishResponse['status'] === 200) {
            $this->assertSame(
                'completed',
                $quiz->status
            );

            $this->assertSame(100, $quiz->score);
            $this->assertSame(10, $quiz->xp_earned);
            $this->assertSame(10, (int) $this->user->xp);

        } else {
            // 終了処理が先に実行された場合
            $this->assertSame(
                'in_progress',
                $quiz->status
            );

            $this->assertNull($quiz->completed_at);
            $this->assertSame(0, (int) $this->user->xp);

            // 回答保存後は正常に終了できる
            $this->actingAs($this->user, 'sanctum')
                ->postJson(
                    "/api/quiz-results/{$quiz->id}/finish"
                )
                ->assertOk();
        }

        $quiz->refresh();
        $this->user->refresh();

        $this->assertSame('completed', $quiz->status);
        $this->assertSame(100, $quiz->score);
        $this->assertSame(10, (int) $this->user->xp);
    }

    // ==========================================
    // 3. 同じクイズの同時終了
    // ==========================================

    public function test_concurrent_finish_awards_xp_only_once(): void
    {
        $quiz = $this->createQuiz(answered: true);

        $uri = "/api/quiz-results/{$quiz->id}/finish";

        [$responseA, $responseB] = $this->runConcurrently(
            $uri,
            [],
            $uri,
            []
        );

        $statuses = [
            $responseA['status'],
            $responseB['status'],
        ];

        sort($statuses);

        $this->assertSame(
            [200, 422],
            $statuses
        );

        $quiz->refresh();
        $this->user->refresh();

        $this->assertSame('completed', $quiz->status);
        $this->assertSame(100, $quiz->score);
        $this->assertSame(10, $quiz->xp_earned);
        $this->assertSame(10, (int) $this->user->xp);
        $this->assertNotNull($quiz->xp_awarded_at);
    }

    // ==========================================
    // 4. 同じレッスンの別クイズを同時終了
    // ==========================================

    public function test_concurrent_quizzes_for_same_lesson_award_xp_once(): void
    {
        $quizA = $this->createQuiz(answered: true);
        $quizB = $this->createQuiz(answered: true);

        [$responseA, $responseB] = $this->runConcurrently(
            "/api/quiz-results/{$quizA->id}/finish",
            [],
            "/api/quiz-results/{$quizB->id}/finish",
            []
        );

        $this->assertSame(200, $responseA['status']);
        $this->assertSame(200, $responseB['status']);

        $quizA->refresh();
        $quizB->refresh();
        $this->user->refresh();

        $this->assertSame('completed', $quizA->status);
        $this->assertSame('completed', $quizB->status);

        $earnedXp = [
            $quizA->xp_earned,
            $quizB->xp_earned,
        ];

        sort($earnedXp);

        $this->assertSame([0, 10], $earnedXp);
        $this->assertSame(10, (int) $this->user->xp);

        $this->assertSame(
            1,
            QuizResult::where('user_id', $this->user->id)
                ->where('lesson_id', $this->lesson->id)
                ->whereNotNull('xp_awarded_at')
                ->count()
        );
    }

    // ==========================================
    // 5. 同じレッスンのクイズを同時開始
    // ==========================================

    public function test_concurrent_quiz_starts_are_not_duplicated(): void
    {
        $uri = "/api/lessons/{$this->lesson->id}/quiz/start";

        // 同じレッスンのクイズを同時に開始
        [$responseA, $responseB] = $this->runConcurrently(
            $uri,
            [],
            $uri,
            []
        );

        // HTTPステータスコードを取得
        $statuses = [
            $responseA['status'],
            $responseB['status'],
        ];

        sort($statuses);

        // 一方は新規作成、もう一方は既存クイズの再利用
        $this->assertSame(
            [200, 201],
            $statuses
        );

        // 対象ユーザーの通常クイズを取得
        $quizzes = QuizResult::query()
            ->where('user_id', $this->user->id)
            ->where('lesson_id', $this->lesson->id)
            ->where('quiz_type', QuizResult::TYPE_NORMAL)
            ->get();

        // クイズが1件だけ作成されている
        $this->assertCount(1, $quizzes);

        $quiz = $quizzes->first();

        // クイズの状態を確認
        $this->assertSame(
            'in_progress',
            $quiz->status
        );

        // 問題数を確認
        $this->assertSame(
            1,
            $quiz->total_questions
        );
    }

    // ==========================================
    // テストデータの削除
    // ==========================================

    protected function tearDown(): void
    {
        try {
            if ($this->user !== null) {
                UserAnswer::where(
                    'user_id',
                    $this->user->id
                )->delete();

                QuizResult::where(
                    'user_id',
                    $this->user->id
                )->delete();

                $this->user->tokens()->delete();
                $this->user->delete();
            }

            $this->answer?->delete();
            $this->question?->delete();
            $this->lesson?->delete();
            $this->unit?->delete();
            $this->course?->delete();

        } finally {
            parent::tearDown();
        }
    }
}
