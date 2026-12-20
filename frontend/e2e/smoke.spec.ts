import { test, expect } from '@playwright/test';

const API_URL = 'http://127.0.0.1:8001';

test.describe('Application smoke tests', () => {
  test('Fun Lessons opens the course list', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Fun Lessons' }).click();
    await expect(page).toHaveURL('/courses');
  });

  test('backend health endpoint is available', async ({ request }) => {
    const response = await request.get(`${API_URL}/up`);

    expect(response.status()).toBe(200);
  });

  test('courses API returns seeded learning content', async ({ request }) => {
    const response = await request.get(`${API_URL}/api/courses`, {
      headers: {
        Accept: 'application/json',
      },
    });

    expect(response.status()).toBe(200);

    const body = await response.json();

    expect(body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: 'Daily English',
          difficulty: 'beginner',
          lessons_count: 6,
        }),
      ]),
    );
  });

  test('home page loads successfully', async ({ page }) => {
    const response = await page.goto('/');

    expect(response?.status()).toBe(200);

    await expect(page.locator('body')).toBeVisible();
  });

  test('courses page displays learning content from the API', async ({ page }) => {
    const apiResponse = page.waitForResponse(
      (response) =>
        response.url() === `${API_URL}/api/courses` &&
        response.request().method() === 'GET',
    );

    const response = await page.goto('/courses');

    expect(response?.status()).toBe(200);

    const coursesResponse = await apiResponse;

    expect(coursesResponse.status()).toBe(200);

    await expect(
      page.getByText('Daily English', { exact: true }).first(),
    ).toBeVisible();
  });
});
