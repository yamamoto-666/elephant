<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Question;
use App\Services\ReviewService;
use Illuminate\Http\Request;

class QuestionBookmarkController extends Controller
{
    public function __construct(
        private readonly ReviewService $reviewService
    ) {}

    // ブックマーク一覧の取得
    public function index(Request $request)
    {
        $user = $request->user();

        $bookmarks = $this->reviewService
            ->getBookmarks($user);

        return response()->json([
            'bookmarks' => $bookmarks,
        ]);
    }

    // ブックマークの登録
    public function store(Request $request, Question $question)
    {
        $user = $request->user();

        $bookmark = $user->questionBookmarks()
            ->firstOrCreate([
                'question_id' => $question->id,
            ]);

        return response()->json([
            'message' => 'Question bookmarked successfully.',
            'is_bookmarked' => true,
            'bookmark' => $bookmark,
        ], $bookmark->wasRecentlyCreated ? 201 : 200);
    }

    // ブックマークの登録解除
    public function destroy(Request $request, Question $question)
    {
        $user = $request->user();

        $user->questionBookmarks()
            ->where('question_id', $question->id)
            ->delete();

        return response()->json([
            'message' => 'Bookmark removed successfully.',
            'is_bookmarked' => false,
        ]);
    }
}
