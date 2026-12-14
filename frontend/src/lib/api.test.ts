import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { apiUrl } from '@/lib/api';

describe('apiUrl', () => {
  beforeEach(() => {
    vi.stubEnv(
      'NEXT_PUBLIC_API_BASE_URL',
      'http://localhost:8000'
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('builds an API URL', () => {
    expect(apiUrl('/api/progress')).toBe(
      'http://localhost:8000/api/progress'
    );
  });

  it('accepts a path without a leading slash', () => {
    expect(apiUrl('api/progress')).toBe(
      'http://localhost:8000/api/progress'
    );
  });

  it('removes trailing slashes from the base URL', () => {
    vi.stubEnv(
      'NEXT_PUBLIC_API_BASE_URL',
      'http://localhost:8000///'
    );

    expect(apiUrl('/api/progress')).toBe(
      'http://localhost:8000/api/progress'
    );
  });

  it('removes multiple leading slashes from the path', () => {
    expect(apiUrl('///api/progress')).toBe(
      'http://localhost:8000/api/progress'
    );
  });

  it('throws an error when the base URL is missing', () => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', undefined);

    expect(() => apiUrl('/api/progress')).toThrow(
      'NEXT_PUBLIC_API_BASE_URLが設定されていません。'
    );
  });

  it('throws an error when the base URL is empty', () => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', '');

    expect(() => apiUrl('/api/progress')).toThrow(
      'NEXT_PUBLIC_API_BASE_URLが設定されていません。'
    );
  });
});
