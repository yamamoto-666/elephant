import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  getBookmarks,
  updateBookmark,
} from '@/lib/api';

import type {
  BookmarksResponse,
  BookmarkMutationResponse,
} from '@/types/bookmark';

const bookmarksData = {
  bookmarks: [],
} satisfies BookmarksResponse;

const bookmarkAddedData = {
  message: 'Bookmark added.',
  is_bookmarked: true,
  bookmark: {
    id: 1,
    user_id: 1,
    question_id: 5,
  },
} satisfies BookmarkMutationResponse;

const bookmarkRemovedData = {
  message: 'Bookmark removed.',
  is_bookmarked: false,
} satisfies BookmarkMutationResponse;

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

function mockCsrfSuccess() {
  document.cookie = 'XSRF-TOKEN=test-token; path=/';

  fetchMock.mockResolvedValueOnce(
    new Response(null, { status: 204 })
  );
}

beforeEach(() => {
  fetchMock.mockReset();

  vi.stubGlobal('fetch', fetchMock);

  vi.stubEnv(
    'NEXT_PUBLIC_API_BASE_URL',
    'http://localhost:8000'
  );

  document.cookie =
    'XSRF-TOKEN=; Max-Age=0; path=/';
});

afterEach(() => {
  document.cookie =
    'XSRF-TOKEN=; Max-Age=0; path=/';

  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('getBookmarks', () => {
  it('returns bookmarks on success', async () => {
    const data = bookmarksData;

    fetchMock.mockResolvedValue(jsonResponse(data));

    await expect(getBookmarks()).resolves.toEqual(data);
  });

  it('returns null on HTTP 401', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({}, 401)
    );

    await expect(getBookmarks()).resolves.toBeNull();
  });

  it.each([403, 500])(
    'throws an error on HTTP %i',
    async (status) => {
      fetchMock.mockResolvedValue(
        jsonResponse({}, status)
      );

      await expect(getBookmarks()).rejects.toThrow(
        'Failed to load bookmarks.'
      );
    }
  );

  it('sends the correct GET request', async () => {
    const controller = new AbortController();

    fetchMock.mockResolvedValue(
      jsonResponse(bookmarksData)
    );

    await getBookmarks(controller.signal);

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      'http://localhost:8000/api/bookmarks/questions',
      {
        method: 'GET',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
        },
        cache: 'no-store',
        signal: controller.signal,
      }
    );
  });

  it('propagates network errors', async () => {
    const error = new TypeError('Failed to fetch');

    fetchMock.mockRejectedValue(error);

    await expect(getBookmarks()).rejects.toBe(error);
  });
});

describe('updateBookmark', () => {
  it('returns the bookmark registration response', async () => {
    mockCsrfSuccess();

    const data = bookmarkAddedData;

    fetchMock.mockResolvedValueOnce(
      jsonResponse(data)
    );

    await expect(
      updateBookmark(5, true)
    ).resolves.toEqual(data);
  });

  it('returns the bookmark removal response', async () => {
    mockCsrfSuccess();

    const data = bookmarkRemovedData;

    fetchMock.mockResolvedValueOnce(
      jsonResponse(data)
    );

    await expect(
      updateBookmark(5, false)
    ).resolves.toEqual(data);
  });

  it('sends a POST request with a CSRF token', async () => {
    mockCsrfSuccess();

    fetchMock.mockResolvedValueOnce(
      jsonResponse(bookmarkAddedData)
    );

    await updateBookmark(5, true);

    expect(fetchMock).toHaveBeenCalledTimes(2);

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'http://localhost:8000/sanctum/csrf-cookie',
      {
        headers: {
          Accept: 'application/json',
        },
        credentials: 'include',
      }
    );

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'http://localhost:8000/api/questions/5/bookmark',
      {
        method: 'POST',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          'X-XSRF-TOKEN': 'test-token',
        },
      }
    );
  });

  it('sends a DELETE request with a CSRF token', async () => {
    mockCsrfSuccess();

    fetchMock.mockResolvedValueOnce(
      jsonResponse(bookmarkRemovedData)
    );

    await updateBookmark(5, false);

    expect(fetchMock).toHaveBeenCalledTimes(2);

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'http://localhost:8000/api/questions/5/bookmark',
      {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          'X-XSRF-TOKEN': 'test-token',
        },
      }
    );
  });

  it('throws an error on HTTP 401', async () => {
    mockCsrfSuccess();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({}, 401)
    );

    await expect(
      updateBookmark(5, true)
    ).rejects.toThrow(
      'Please log in to bookmark questions.'
    );
  });

  it('throws an error on HTTP 419', async () => {
    mockCsrfSuccess();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({}, 419)
    );

    await expect(
      updateBookmark(5, true)
    ).rejects.toThrow(
      'Your session has expired. Please try again.'
    );
  });

  it.each([403, 500])(
    'throws an error on HTTP %i',
    async (status) => {
      mockCsrfSuccess();

      fetchMock.mockResolvedValueOnce(
        jsonResponse({}, status)
      );

      await expect(
        updateBookmark(5, true)
      ).rejects.toThrow(
        'Failed to update bookmark.'
      );
    }
  );

  it('does not update a bookmark when CSRF retrieval fails', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, { status: 500 })
    );

    await expect(
      updateBookmark(5, true)
    ).rejects.toThrow(
      'CSRFトークンを取得できませんでした (HTTP500)'
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('propagates network errors during bookmark updates', async () => {
    mockCsrfSuccess();

    const error = new TypeError('Failed to fetch');

    fetchMock.mockRejectedValueOnce(error);

    await expect(
      updateBookmark(5, true)
    ).rejects.toBe(error);
  });
});
