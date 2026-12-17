import { test, expect, type Page } from '@playwright/test';

const COURSE_ID = 1;
const COURSE_TITLE = 'Daily English';

function courseCard(page: Page) {
  return page.getByRole('article').filter({
    has: page.getByRole('heading', {
      name: COURSE_TITLE,
      exact: true,
    }),
  });
}

function searchBox(page: Page) {
  return page.getByRole('searchbox', {
    name: 'コースを検索',
  });
}

function levelButton(page: Page, name: string) {
  return page.getByRole('group', {
    name: '難易度フィルター',
  }).getByRole('button', {
    name,
    exact: true,
  });
}

function unitOne(page: Page) {
  return page.getByRole('button', {
    name: 'Unit 1 — Greetings',
    exact: true,
  });
}

function unitTwo(page: Page) {
  return page.getByRole('button', {
    name: 'Unit 2 — Shopping and Dining',
    exact: true,
  });
}

async function openCourses(page: Page) {
  await page.goto('/courses');

  await expect(
    page.getByRole('heading', {
      name: 'Courses',
      exact: true,
    }),
  ).toBeVisible();

  await expect(courseCard(page)).toBeVisible();
}

async function openCourseDetail(page: Page) {
  await page.goto(`/courses/${COURSE_ID}`);

  await expect(
    page.getByRole('heading', {
      name: COURSE_TITLE,
      level: 1,
      exact: true,
    }),
  ).toBeVisible();

  await expect(unitOne(page)).toBeVisible();
}

async function expectNoResults(page: Page) {
  await expect(
    page.getByText(
      '条件に一致するコースがありません。',
      { exact: true },
    ),
  ).toBeVisible();

  await expect(courseCard(page)).toHaveCount(0);
}

async function selectLevel(page: Page, name: string) {
  const button = levelButton(page, name);

  await button.click();

  await expect(button)
    .toHaveAttribute('aria-pressed', 'true');
}

test.describe('Course browsing and filtering', () => {
  test.beforeEach(async ({ page }) => {
    await openCourses(page);
  });

  test('displays seeded course information', async ({ page }) => {
    const card = courseCard(page);

    await expect(
      card.getByText('Beginner', { exact: true }),
    ).toBeVisible();

    await expect(
      card.getByText('6 lessons', { exact: true }),
    ).toBeVisible();

    await expect(
      card.getByText('View lessons', { exact: true }),
    ).toBeVisible();

    await expect(levelButton(page, 'All'))
      .toHaveAttribute('aria-pressed', 'true');
  });

  test('finds courses by partial title', async ({ page }) => {
    await searchBox(page).fill('nonexistent-course');
    await expectNoResults(page);

    await searchBox(page).fill('Daily');

    await expect(courseCard(page)).toBeVisible();
  });

  test('searches courses without case sensitivity', async ({
    page,
  }) => {
    await searchBox(page).fill('nonexistent-course');
    await expectNoResults(page);

    await searchBox(page).fill('DAILY ENGLISH');

    await expect(courseCard(page)).toBeVisible();
  });

  test('trims whitespace from search terms', async ({ page }) => {
    await searchBox(page).fill('nonexistent-course');
    await expectNoResults(page);

    await searchBox(page).fill('  Daily English  ');

    await expect(courseCard(page)).toBeVisible();
  });

  test('displays an empty state for unmatched searches', async ({
    page,
  }) => {
    await searchBox(page).fill('nonexistent-course');

    await expectNoResults(page);
  });

  test('restores courses when the search is cleared', async ({
    page,
  }) => {
    await searchBox(page).fill('nonexistent-course');
    await expectNoResults(page);

    await searchBox(page).clear();

    await expect(courseCard(page)).toBeVisible();
  });

  test('displays beginner courses with the beginner filter', async ({
    page,
  }) => {
    await selectLevel(page, 'Intermediate');
    await expectNoResults(page);

    await selectLevel(page, 'Beginner');

    await expect(courseCard(page)).toBeVisible();

    await expect(levelButton(page, 'All'))
      .toHaveAttribute('aria-pressed', 'false');
  });

  test('excludes beginner courses from intermediate results', async ({
    page,
  }) => {
    await selectLevel(page, 'Intermediate');

    await expectNoResults(page);
  });

  test('excludes beginner courses from advanced results', async ({
    page,
  }) => {
    await selectLevel(page, 'Advanced');

    await expectNoResults(page);
  });

  test('restores courses after selecting all levels', async ({
    page,
  }) => {
    await selectLevel(page, 'Advanced');

    await expectNoResults(page);

    await selectLevel(page, 'All');

    await expect(courseCard(page)).toBeVisible();

    await expect(levelButton(page, 'Advanced'))
      .toHaveAttribute('aria-pressed', 'false');
  });

  test('navigates from a course card to course details', async ({
    page,
  }) => {
    const link = page.getByRole('link').filter({
      has: courseCard(page),
    });

    await expect(link)
      .toHaveAttribute('href', '/courses/1');

    await link.click();

    await expect(page).toHaveURL(/\/courses\/1$/);

    await expect(
      page.getByRole('heading', {
        name: COURSE_TITLE,
        level: 1,
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.getByText('Beginner / 6 Lessons', {
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.getByRole('progressbar', {
        name: 'Course progress',
        exact: true,
      }),
    ).toHaveAttribute('aria-valuenow', '0');

    await expect(
      page.getByRole('link', {
        name: 'Log in to track your progress.',
        exact: true,
      }),
    ).toHaveAttribute('href', '/login');
  });
});

test.describe('Course units and lessons', () => {
  test.beforeEach(async ({ page }) => {
    await openCourseDetail(page);
  });

  test('expands the first unit and displays its lessons', async ({
    page,
  }) => {
    await expect(unitOne(page))
      .toHaveAttribute('aria-expanded', 'true');

    await expect(unitTwo(page))
      .toHaveAttribute('aria-expanded', 'false');

    for (const title of [
      'Basic Greetings',
      'Introducing Yourself',
      'Hobbies and Interests',
    ]) {
      await expect(
        page.getByText(title, { exact: true }),
      ).toBeVisible();
    }

    await expect(
      page.getByText('Ordering Food', { exact: true }),
    ).toHaveCount(0);

    await expect(
      page.getByRole('link', {
        name: 'Start →',
        exact: true,
      }),
    ).toHaveCount(3);

    const lesson = page.getByRole('listitem').filter({
      has: page.getByText('Basic Greetings', {
        exact: true,
      }),
    });

    await expect(
      lesson.getByRole('link', {
        name: 'Start →',
        exact: true,
      }),
    ).toHaveAttribute('href', '/lessons/1/quiz');
  });

  test('switches between units and their lessons', async ({
    page,
  }) => {
    await unitTwo(page).click();

    await expect(unitOne(page))
      .toHaveAttribute('aria-expanded', 'false');

    await expect(unitTwo(page))
      .toHaveAttribute('aria-expanded', 'true');

    await expect(
      page.getByText('Basic Greetings', { exact: true }),
    ).toHaveCount(0);

    for (const title of [
      'Ordering Food',
      'Shopping',
      'At a Café',
    ]) {
      await expect(
        page.getByText(title, { exact: true }),
      ).toBeVisible();
    }

    await expect(
      page.getByRole('link', {
        name: 'Start →',
        exact: true,
      }),
    ).toHaveCount(3);
  });

  test('collapses and reopens an expanded unit', async ({
    page,
  }) => {
    await unitOne(page).click();

    await expect(unitOne(page))
      .toHaveAttribute('aria-expanded', 'false');

    await expect(
      page.getByRole('link', {
        name: 'Start →',
        exact: true,
      }),
    ).toHaveCount(0);

    await unitOne(page).click();

    await expect(unitOne(page))
      .toHaveAttribute('aria-expanded', 'true');

    await expect(
      page.getByText('Basic Greetings', { exact: true }),
    ).toBeVisible();
  });

  test('switches between units and about sections', async ({
    page,
  }) => {
    const tabs = page.getByRole('group', {
      name: 'Course details sections',
    });

    const units = tabs.getByRole('button', {
      name: 'Units',
      exact: true,
    });

    const about = tabs.getByRole('button', {
      name: 'About',
      exact: true,
    });

    await expect(units)
      .toHaveAttribute('aria-pressed', 'true');

    await about.click();

    await expect(about)
      .toHaveAttribute('aria-pressed', 'true');

    await expect(units)
      .toHaveAttribute('aria-pressed', 'false');

    await expect(
      page.getByRole('heading', {
        name: 'About this Course',
        exact: true,
      }),
    ).toBeVisible();

    await expect(unitOne(page)).toHaveCount(0);

    await units.click();

    await expect(unitOne(page)).toBeVisible();

    await expect(
      page.getByRole('heading', {
        name: 'About this Course',
        exact: true,
      }),
    ).toHaveCount(0);
  });
});

test('displays a not found state for an unknown course', async ({
  page,
}) => {
  await page.goto('/courses/999999999');

  await expect(
    page.getByText('Course not found.', {
      exact: true,
    }),
  ).toBeVisible();

  const backLink = page.getByRole('link', {
    name: '← Back to Courses',
    exact: true,
  });

  await expect(backLink)
    .toHaveAttribute('href', '/courses');

  await backLink.click();

  await expect(page).toHaveURL(/\/courses$/);

  await expect(courseCard(page)).toBeVisible();
});
