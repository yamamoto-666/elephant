import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import CourseTabs from './CourseTabs';

const fetchMock = vi.fn();

const units = [
  {
    id: 10,
    title: 'Greetings',
    order_number: 1,
    lessons: [
      {
        id: 101,
        title: 'Hello and Goodbye',
        order_number: 1,
      },
      {
        id: 102,
        title: 'Introducing Yourself',
        order_number: 2,
      },
    ],
  },
  {
    id: 20,
    title: 'Vocabulary',
    order_number: 2,
    lessons: [
      {
        id: 201,
        title: 'Numbers',
        order_number: 1,
      },
    ],
  },
];

function successResponse(data = units) {
  return new Response(JSON.stringify({ data }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

describe('CourseTabs', () => {
  beforeEach(() => {
    fetchMock.mockReset();

    fetchMock.mockImplementation(async () =>
      successResponse()
    );

    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv(
      'NEXT_PUBLIC_API_BASE_URL',
      'http://localhost:8000'
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('selects the Units section by default', async () => {
    render(<CourseTabs courseId={1} />);

    expect(
      screen.getByRole('button', { name: 'Units' })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByRole('button', { name: 'About' })
    ).toHaveAttribute('aria-pressed', 'false');

    await screen.findByRole('button', {
      name: /Greetings/,
    });
  });

  it('renders a loading status while fetching units', () => {
    fetchMock.mockImplementation(
      () => new Promise<Response>(() => {})
    );

    render(<CourseTabs courseId={1} />);

    expect(screen.getByRole('status'))
      .toBeInTheDocument();
  });

  it('fetches units from the correct API endpoint', async () => {
    render(<CourseTabs courseId={42} />);

    await screen.findByRole('button', {
      name: /Greetings/,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8000/api/courses/42/units',
      expect.objectContaining({
        headers: {
          Accept: 'application/json',
        },
        signal: expect.any(AbortSignal),
      })
    );
  });

  it('renders the fetched units', async () => {
    render(<CourseTabs courseId={1} />);

    expect(
      await screen.findByRole('button', {
        name: /Greetings/,
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: /Vocabulary/,
      })
    ).toBeInTheDocument();
  });

  it('expands the first unit by default', async () => {
    render(<CourseTabs courseId={1} />);

    const firstUnit = await screen.findByRole('button', {
      name: /Greetings/,
    });

    expect(firstUnit)
      .toHaveAttribute('aria-expanded', 'true');

    expect(
      screen.getByText('Hello and Goodbye')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: /Vocabulary/,
      })
    ).toHaveAttribute('aria-expanded', 'false');

    expect(
      screen.queryByText('Numbers')
    ).not.toBeInTheDocument();
  });

  it('collapses an expanded unit when clicked', async () => {
    const user = userEvent.setup();

    render(<CourseTabs courseId={1} />);

    const firstUnit = await screen.findByRole('button', {
      name: /Greetings/,
    });

    await user.click(firstUnit);

    expect(firstUnit)
      .toHaveAttribute('aria-expanded', 'false');

    expect(
      screen.queryByText('Hello and Goodbye')
    ).not.toBeInTheDocument();
  });

  it('opens another unit and closes the previous unit', async () => {
    const user = userEvent.setup();

    render(<CourseTabs courseId={1} />);

    const secondUnit = await screen.findByRole('button', {
      name: /Vocabulary/,
    });

    await user.click(secondUnit);

    expect(secondUnit)
      .toHaveAttribute('aria-expanded', 'true');

    expect(
      screen.getByRole('button', {
        name: /Greetings/,
      })
    ).toHaveAttribute('aria-expanded', 'false');

    expect(screen.getByText('Numbers'))
      .toBeInTheDocument();

    expect(
      screen.queryByText('Hello and Goodbye')
    ).not.toBeInTheDocument();
  });

  it('renders links to the correct quiz pages', async () => {
    render(<CourseTabs courseId={1} />);

    await screen.findByText('Hello and Goodbye');

    const links = screen.getAllByRole('link', {
      name: /Start/,
    });

    expect(links).toHaveLength(2);

    expect(links[0])
      .toHaveAttribute('href', '/lessons/101/quiz');

    expect(links[1])
      .toHaveAttribute('href', '/lessons/102/quiz');
  });

  it('renders an empty state when no units exist', async () => {
    fetchMock.mockResolvedValueOnce(
      successResponse([])
    );

    render(<CourseTabs courseId={1} />);

    expect(
      await screen.findByText(
        'このコースにはまだユニットがありません。'
      )
    ).toBeInTheDocument();
  });

  it('switches to the About section', async () => {
    const user = userEvent.setup();

    render(
      <CourseTabs
        courseId={1}
        description="Learn basic English."
      />
    );

    await screen.findByRole('button', {
      name: /Greetings/,
    });

    await user.click(
      screen.getByRole('button', { name: 'About' })
    );

    expect(
      screen.getByRole('heading', {
        name: 'About this Course',
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText('Learn basic English.')
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: /Greetings/,
      })
    ).not.toBeInTheDocument();
  });

  it('renders a fallback when the description is missing', async () => {
    const user = userEvent.setup();

    render(<CourseTabs courseId={1} />);

    await screen.findByRole('button', {
      name: /Greetings/,
    });

    await user.click(
      screen.getByRole('button', { name: 'About' })
    );

    expect(
      screen.getByText(
        'Course description is not available.'
      )
    ).toBeInTheDocument();
  });

  it('returns to Units without fetching again', async () => {
    const user = userEvent.setup();

    render(<CourseTabs courseId={1} />);

    await screen.findByRole('button', {
      name: /Greetings/,
    });

    await user.click(
      screen.getByRole('button', { name: 'About' })
    );

    await user.click(
      screen.getByRole('button', { name: 'Units' })
    );

    expect(
      screen.getByRole('button', {
        name: /Greetings/,
      })
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('renders an error message for an unsuccessful HTTP response', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    fetchMock.mockResolvedValueOnce(
      new Response(null, { status: 500 })
    );

    render(<CourseTabs courseId={1} />);

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'ユニットを取得できませんでした。'
    );

    expect(
      screen.getByRole('button', {
        name: 'もう一度読み込む',
      })
    ).toBeInTheDocument();
  });

  it('renders an error message when the network fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    fetchMock.mockRejectedValueOnce(
      new TypeError('Network error')
    );

    render(<CourseTabs courseId={1} />);

    expect(
      await screen.findByRole('alert')
    ).toBeInTheDocument();
  });

  it('recovers after retrying a failed request', async () => {
    const user = userEvent.setup();

    vi.spyOn(console, 'error').mockImplementation(() => {});

    fetchMock.mockResolvedValueOnce(
      new Response(null, { status: 500 })
    );

    render(<CourseTabs courseId={1} />);

    await screen.findByRole('alert');

    await user.click(
      screen.getByRole('button', {
        name: 'もう一度読み込む',
      })
    );

    expect(
      await screen.findByRole('button', {
        name: /Greetings/,
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('alert')
    ).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('aborts the pending request when unmounted', async () => {
    fetchMock.mockImplementation(
      () => new Promise<Response>(() => {})
    );

    const { unmount } = render(
      <CourseTabs courseId={1} />
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const options = fetchMock.mock.calls[0][1] as RequestInit;
    const signal = options.signal;

    expect(signal?.aborted).toBe(false);

    unmount();

    expect(signal?.aborted).toBe(true);
  });
});
