<?php

namespace Tests\Unit;

use App\Models\User;
use App\Services\ReviewService;
use Illuminate\Support\Collection;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;

class ReviewServiceTest extends TestCase
{
    private function createService(
        array $mistakeIds = [],
        array $bookmarkIds = []
    ): ReviewService {
        return new class($mistakeIds, $bookmarkIds) extends ReviewService
        {
            public function __construct(
                private array $mistakeIds,
                private array $bookmarkIds
            ) {}

            public function getMistakes(User $user): Collection
            {
                return collect($this->mistakeIds)->map(
                    fn ($id) => ['question_id' => $id]
                );
            }

            public function getBookmarks(User $user): Collection
            {
                return collect($this->bookmarkIds)->map(
                    fn ($id) => ['question_id' => $id]
                );
            }
        };
    }

    // 1. 復習対象が存在しない場合
    public function test_review_returns_empty_collection(): void
    {
        $service = $this->createService();

        $result = $service->getReviewQuestionIds(
            new User,
            'all'
        );

        $this->assertInstanceOf(Collection::class, $result);
        $this->assertSame([], $result->all());
    }

    // 2. Mistakesのみ取得
    public function test_returns_only_mistake_question_ids(): void
    {
        $service = $this->createService(
            [1, 2, 3],
            [4, 5]
        );

        $result = $service->getReviewQuestionIds(
            new User,
            'mistakes'
        );

        $this->assertSame([1, 2, 3], $result->all());
    }

    // 3. Bookmarksのみ取得
    public function test_returns_only_bookmark_question_ids(): void
    {
        $service = $this->createService(
            [1, 2, 3],
            [4, 5]
        );

        $result = $service->getReviewQuestionIds(
            new User,
            'bookmarks'
        );

        $this->assertSame([4, 5], $result->all());
    }

    // 4. MistakesとBookmarksを統合
    public function test_all_combines_mistakes_and_bookmarks(): void
    {
        $service = $this->createService(
            [1, 2, 3],
            [4, 5]
        );

        $result = $service->getReviewQuestionIds(
            new User,
            'all'
        );

        $this->assertSame(
            [1, 2, 3, 4, 5],
            $result->all()
        );
    }

    // 5. 重複する問題を除外
    public function test_all_removes_duplicate_question_ids(): void
    {
        $service = $this->createService(
            [1, 2, 3],
            [3, 4, 5]
        );

        $result = $service->getReviewQuestionIds(
            new User,
            'all'
        );

        $this->assertSame(
            [1, 2, 3, 4, 5],
            $result->all()
        );

        $this->assertCount(5, $result);
    }

    // 6. デフォルトはAll
    public function test_default_review_type_is_all(): void
    {
        $service = $this->createService(
            [1, 2],
            [2, 3]
        );

        $result = $service->getReviewQuestionIds(
            new User
        );

        $this->assertSame([1, 2, 3], $result->all());
    }

    // 7. 不正な復習タイプ
    public function test_invalid_review_type_throws_exception(): void
    {
        $service = $this->createService();

        $this->expectException(
            InvalidArgumentException::class
        );

        $this->expectExceptionMessage(
            'Invalid review type.'
        );

        $service->getReviewQuestionIds(
            new User,
            'invalid'
        );
    }

    // 8. インデックスを振り直す
    public function test_review_question_ids_are_reindexed(): void
    {
        $service = $this->createService(
            [1, 1, 2],
            [2, 3, 3]
        );

        $result = $service->getReviewQuestionIds(
            new User,
            'all'
        );

        $this->assertSame(
            [0, 1, 2],
            $result->keys()->all()
        );

        $this->assertSame([1, 2, 3], $result->all());
    }
}
