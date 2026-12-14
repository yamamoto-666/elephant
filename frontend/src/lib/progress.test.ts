import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { getProgress } from '@/lib/api';
import type { ProgressResponse } from '@/types/progress';

const fetchMock = vi.fn<typeof fetch>();

const progressData = {
  total_xp: 160,
  level: 1,
  completed_lessons: 4,
  average_score: 70,
  course_progress: [],
  learning_activity: [],
  study_streak: 0,
} satisfies ProgressResponse;

function mockResponse(status = 200) {
  return new Response(JSON.stringify(progressData), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

function mockTimezone(timeZone: string) {
  const options = new Intl.DateTimeFormat().resolvedOptions();

  vi.spyOn(
    Intl.DateTimeFormat.prototype,
    'resolvedOptions'
  ).mockReturnValue({
    ...options,
    timeZone,
  });
}

describe('getProgress', () => {
  beforeEach(() => {
    fetchMock.mockReset();

    vi.stubGlobal('fetch', fetchMock);

    vi.stubEnv(
      'NEXT_PUBLIC_API_BASE_URL',
      'http://localhost:8000'
    );

    mockTimezone('Asia/Tokyo');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('returns progress data on success', async () => {
    fetchMock.mockResolvedValue(mockResponse());

    await expect(getProgress()).resolves.toEqual(progressData);
  });

  it('returns null when unauthenticated', async () => {
    fetchMock.mockResolvedValue(mockResponse(401));

    await expect(getProgress()).resolves.toBeNull();
  });

  it('throws an error on HTTP 403', async () => {
    fetchMock.mockResolvedValue(mockResponse(403));

    await expect(getProgress()).rejects.toThrow(
      'Failed to load progress. (HTTP 403)'
    );
  });

  it('throws an error on HTTP 500', async () => {
    fetchMock.mockResolvedValue(mockResponse(500));

    await expect(getProgress()).rejects.toThrow(
      'Failed to load progress. (HTTP 500)'
    );
  });

  it('propagates network errors', async () => {
    const error = new TypeError('Failed to fetch');

    fetchMock.mockRejectedValue(error);

    await expect(getProgress()).rejects.toBe(error);
  });

  it('sends the browser timezone', async () => {
    fetchMock.mockResolvedValue(mockResponse());

    await getProgress();

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8000/api/progress?timezone=Asia%2FTokyo',
      expect.any(Object)
    );
  });

  it('falls back to UTC when timezone is empty', async () => {
    mockTimezone('');

    fetchMock.mockResolvedValue(mockResponse());

    await getProgress();

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8000/api/progress?timezone=UTC',
      expect.any(Object)
    );
  });

  it('uses cookie authentication and JSON headers', async () => {
    fetchMock.mockResolvedValue(mockResponse());

    await getProgress();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        method: 'GET',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
        },
      })
    );
  });

  it('disables caching', async () => {
    fetchMock.mockResolvedValue(mockResponse());

    await getProgress();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        cache: 'no-store',
      })
    );
  });

  it('passes the AbortSignal to fetch', async () => {
    const controller = new AbortController();

    fetchMock.mockResolvedValue(mockResponse());

    await getProgress(controller.signal);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        signal: controller.signal,
      })
    );
  });

  it('propagates abort errors', async () => {
    const error = new DOMException(
      'The operation was aborted.',
      'AbortError'
    );

    fetchMock.mockRejectedValue(error);

    await expect(getProgress()).rejects.toBe(error);
  });
});
