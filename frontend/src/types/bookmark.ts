export type Bookmark = {
  id: number;
  user_id: number;
  question_id: number;
};

export type BookmarksResponse = {
  bookmarks: Bookmark[];
};

export type BookmarkMutationResponse = {
  message: string;
  is_bookmarked: boolean;
  bookmark?: Bookmark;
};