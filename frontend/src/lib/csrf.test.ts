import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { getCsrfToken } from '@/lib/api';

const fetchMock = vi.fn<typeof fetch>();

function clearCookies() {
  document.cookie.split(';').forEach((cookie) => {
    const name = cookie.split('=')[0].trim();

    if (name) {
      document.cookie =
        `${name}=; Max-Age=0; path=/`;
    }
  });
}

describe('getCsrfToken', () => {
  beforeEach(() => {
    fetchMock.mockReset();

    vi.stubGlobal('fetch', fetchMock);

    vi.stubEnv(
      'NEXT_PUBLIC_API_BASE_URL',
      'http://localhost:8000'
    );

    clearCookies();
  });

  afterEach(() => {
    clearCookies();

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('returns the CSRF token from the cookie', async () => {
    document.cookie = 'XSRF-TOKEN=test-token; path=/';

    fetchMock.mockResolvedValue(
      new Response(null, { status: 204 })
    );

    await expect(getCsrfToken()).resolves.toBe(
      'test-token'
    );
  });

  it('decodes the URL-encoded token', async () => {
    document.cookie =
      'XSRF-TOKEN=abc%2B123%3D; path=/';

    fetchMock.mockResolvedValue(
      new Response(null, { status: 204 })
    );

    await expect(getCsrfToken()).resolves.toBe(
      'abc+123='
    );
  });

  it('finds the token among multiple cookies', async () => {
    document.cookie = 'theme=dark; path=/';
    document.cookie = 'XSRF-TOKEN=csrf-token; path=/';
    document.cookie = 'language=ja; path=/';

    fetchMock.mockResolvedValue(
      new Response(null, { status: 204 })
    );

    await expect(getCsrfToken()).resolves.toBe(
      'csrf-token'
    );
  });

  it('throws when the CSRF cookie is missing', async () => {
    document.cookie = 'theme=dark; path=/';

    fetchMock.mockResolvedValue(
      new Response(null, { status: 204 })
    );

    await expect(getCsrfToken()).rejects.toThrow(
      'CSRFトークンのCookieが見つかりません'
    );
  });

  it('throws an error on HTTP 403', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, { status: 403 })
    );

    await expect(getCsrfToken()).rejects.toThrow(
      'CSRFトークンを取得できませんでした (HTTP403)'
    );
  });

  it('throws an error on HTTP 500', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, { status: 500 })
    );

    await expect(getCsrfToken()).rejects.toThrow(
      'CSRFトークンを取得できませんでした (HTTP500)'
    );
  });

  it('propagates network errors', async () => {
    const error = new TypeError('Failed to fetch');

    fetchMock.mockRejectedValue(error);

    await expect(getCsrfToken()).rejects.toBe(error);
  });

  it('requests the Sanctum CSRF endpoint with credentials', async () => {
    document.cookie = 'XSRF-TOKEN=test-token; path=/';

    fetchMock.mockResolvedValue(
      new Response(null, { status: 204 })
    );

    await getCsrfToken();

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      'http://localhost:8000/sanctum/csrf-cookie',
      {
        headers: {
          Accept: 'application/json',
        },
        credentials: 'include',
      }
    );
  });
});
