import {
  act,
  cleanup,
  render,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import AuthStatus from './AuthStatus';
import { getCsrfToken } from '@/lib/api';

vi.mock('@/lib/api', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/lib/api')>();

  return {
    ...actual,
    getCsrfToken: vi.fn(),
  };
});

const replaceMock = vi.fn();
const fetchMock = vi.fn();
const csrfMock = vi.mocked(getCsrfToken);

const authUser = {
  id: 1,
  name: 'Test User',
};

const variants = [
  {
    variant: 'sidebar',
    loadingText: 'ログイン状態を確認中…',
    loginText: 'ログイン',
    logoutText: 'ログアウト',
    errorText: 'ログイン状態を取得できませんでした。',
  },
  {
    variant: 'header',
    loadingText: 'Loading...',
    loginText: 'Login',
    logoutText: 'Logout',
    errorText: 'Unable to check login status.',
  },
] as const;

function authenticatedResponse() {
  return new Response(JSON.stringify(authUser), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

describe('AuthStatus', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    csrfMock.mockReset();

    fetchMock.mockImplementation(async () =>
      authenticatedResponse()
    );

    csrfMock.mockResolvedValue('test-csrf-token');

    vi.stubGlobal('location', { replace: replaceMock });
    vi.stubGlobal('fetch', fetchMock);

    vi.stubEnv(
      'NEXT_PUBLIC_API_BASE_URL',
      'http://localhost:8000'
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it.each(variants)(
    'renders the loading state in $variant',
    ({ variant, loadingText }) => {
      fetchMock.mockImplementation(
        () => new Promise<Response>(() => {})
      );

      render(<AuthStatus variant={variant} />);

      expect(screen.getByRole('status'))
        .toHaveTextContent(loadingText);

      expect(screen.queryByRole('button'))
        .not.toBeInTheDocument();
    }
  );

  it.each(variants)(
    'renders the guest state in $variant',
    async ({ variant, loginText }) => {
      fetchMock.mockResolvedValueOnce(
        new Response(null, { status: 401 })
      );

      render(<AuthStatus variant={variant} />);

      expect(
        await screen.findByRole('link', {
          name: loginText,
        })
      ).toHaveAttribute('href', '/login');

      expect(screen.queryByRole('button'))
        .not.toBeInTheDocument();

      if (variant === 'header') {
        expect(
          screen.getByRole('link', { name: 'Sign up' })
        ).toHaveAttribute('href', '/register');
      }
    }
  );

  it.each(variants)(
    'renders the authenticated state in $variant',
    async ({ variant, logoutText, loginText }) => {
      render(<AuthStatus variant={variant} />);

      expect(
        await screen.findByText('Test User')
      ).toBeInTheDocument();

      expect(
        screen.getByRole('button', {
          name: logoutText,
        })
      ).toBeEnabled();

      expect(
        screen.queryByRole('link', {
          name: loginText,
        })
      ).not.toBeInTheDocument();
    }
  );

  it.each(variants)(
    'renders an HTTP error in $variant',
    async ({ variant, errorText }) => {
      vi.spyOn(console, 'error')
        .mockImplementation(() => {});

      fetchMock.mockResolvedValueOnce(
        new Response(null, { status: 500 })
      );

      render(<AuthStatus variant={variant} />);

      expect(
        await screen.findByRole('alert')
      ).toHaveTextContent(errorText);
    }
  );

  it('requests the user with credentials and no cache', async () => {
    render(<AuthStatus />);

    await screen.findByText('Test User');

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8000/api/user',
      expect.objectContaining({
        headers: {
          Accept: 'application/json',
        },
        credentials: 'include',
        cache: 'no-store',
        signal: expect.any(AbortSignal),
      })
    );
  });

  it('renders an error when the network request fails', async () => {
    vi.spyOn(console, 'error')
      .mockImplementation(() => {});

    fetchMock.mockRejectedValueOnce(
      new TypeError('Network error')
    );

    render(<AuthStatus />);

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'ログイン状態を取得できませんでした。'
    );
  });

  it.each(variants)(
    'logs out successfully in $variant',
    async ({ variant, logoutText, loginText }) => {
      const user = userEvent.setup();

      fetchMock
        .mockResolvedValueOnce(authenticatedResponse())
        .mockResolvedValueOnce(
          new Response(null, { status: 204 })
        );

      render(<AuthStatus variant={variant} />);

      await user.click(
        await screen.findByRole('button', {
          name: logoutText,
        })
      );

      expect(
        await screen.findByRole('link', {
          name: loginText,
        })
      ).toBeInTheDocument();

      expect(csrfMock).toHaveBeenCalledTimes(1);

      expect(fetchMock).toHaveBeenCalledTimes(2);

      expect(replaceMock).toHaveBeenCalledWith('/login');
      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        'http://localhost:8000/logout',
        {
          method: 'POST',
          credentials: 'include',
          headers: {
            Accept: 'application/json',
            'X-XSRF-TOKEN': 'test-csrf-token',
          },
        }
      );

      expect(screen.queryByText('Test User'))
        .not.toBeInTheDocument();
    }
  );

  it('returns to the guest state if the session has expired', async () => {
    const user = userEvent.setup();

    fetchMock
      .mockResolvedValueOnce(authenticatedResponse())
      .mockResolvedValueOnce(
        new Response(null, { status: 401 })
      );

    render(<AuthStatus />);

    await user.click(
      await screen.findByRole('button', {
        name: 'ログアウト',
      })
    );

    expect(
      await screen.findByRole('link', {
        name: 'ログイン',
      })
    ).toBeInTheDocument();

    expect(replaceMock).toHaveBeenCalledWith('/login');
    expect(screen.queryByRole('alert'))
      .not.toBeInTheDocument();
  });

  it('retains the authenticated state after logout failure and allows retry', async () => {
    const user = userEvent.setup();

    vi.spyOn(console, 'error')
      .mockImplementation(() => {});

    fetchMock
      .mockResolvedValueOnce(authenticatedResponse())
      .mockResolvedValueOnce(
        new Response(null, { status: 500 })
      )
      .mockResolvedValueOnce(
        new Response(null, { status: 204 })
      );

    render(<AuthStatus />);

    await user.click(
      await screen.findByRole('button', {
        name: 'ログアウト',
      })
    );

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'ログアウトできませんでした。もう一度お試しください。'
    );

    expect(screen.getByText('Test User'))
      .toBeInTheDocument();

    expect(replaceMock).not.toHaveBeenCalled();
    const logoutButton = screen.getByRole('button', {
      name: 'ログアウト',
    });

    expect(logoutButton).toBeEnabled();

    await user.click(logoutButton);

    expect(
      await screen.findByRole('link', {
        name: 'ログイン',
      })
    ).toBeInTheDocument();

    expect(screen.queryByRole('alert'))
      .not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(csrfMock).toHaveBeenCalledTimes(2);
  });

  it('does not send a logout request if CSRF retrieval fails', async () => {
    const user = userEvent.setup();

    vi.spyOn(console, 'error')
      .mockImplementation(() => {});

    csrfMock.mockRejectedValueOnce(
      new Error('CSRF retrieval failed')
    );

    render(<AuthStatus />);

    await user.click(
      await screen.findByRole('button', {
        name: 'ログアウト',
      })
    );

    expect(
      await screen.findByRole('alert')
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(screen.getByText('Test User'))
      .toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'ログアウト',
      })
    ).toBeEnabled();
  });

  it('prevents additional clicks while logout is pending', async () => {
    const user = userEvent.setup();

    let resolveLogout!: (response: Response) => void;

    const pendingLogout = new Promise<Response>(
      (resolve) => {
        resolveLogout = resolve;
      }
    );

    fetchMock
      .mockResolvedValueOnce(authenticatedResponse())
      .mockReturnValueOnce(pendingLogout);

    render(<AuthStatus />);

    await user.click(
      await screen.findByRole('button', {
        name: 'ログアウト',
      })
    );

    const pendingButton = screen.getByRole('button', {
      name: 'ログアウト中...',
    });

    expect(pendingButton).toBeDisabled();

    await user.click(pendingButton);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(csrfMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveLogout(
        new Response(null, { status: 204 })
      );
    });

    expect(
      await screen.findByRole('link', {
        name: 'ログイン',
      })
    ).toBeInTheDocument();
  });

  it('aborts the authentication request when unmounted', () => {
    fetchMock.mockImplementation(
      () => new Promise<Response>(() => {})
    );

    const { unmount } = render(<AuthStatus />);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const options =
      fetchMock.mock.calls[0][1] as RequestInit;

    const signal = options.signal;

    expect(signal?.aborted).toBe(false);

    unmount();

    expect(signal?.aborted).toBe(true);
  });
});
