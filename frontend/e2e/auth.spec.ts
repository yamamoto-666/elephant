import { test, expect } from '@playwright/test';

import {
  API_URL,
  createTestUser,
  fillRegistrationForm,
  registerUser,
  fillLoginForm,
  loginUser,
  logoutUser,
  getCurrentUser,
} from './helpers/auth';

test.describe('Authentication', () => {
  test('registers a new user successfully', async ({ page }) => {
    const user = createTestUser();

    await registerUser(page, user);

    await expect(
      page.getByRole('link', {
        name: 'Log in',
        exact: true,
      }),
    ).toBeVisible();
  });

  test('logs in with valid credentials', async ({ page }) => {
    const user = createTestUser();

    await registerUser(page, user);
    await loginUser(page, user);

    const response = await getCurrentUser(page);

    expect(response.status()).toBe(200);

    const body = await response.json();

    expect(body).toMatchObject({
      name: user.name,
      email: user.email,
    });
  });

  test('preserves authentication after page reload', async ({ page }) => {
    const user = createTestUser();

    await registerUser(page, user);
    await loginUser(page, user);

    await page.reload();

    await expect(
      page.getByText(user.name, { exact: true }),
    ).toBeVisible();

    const response = await getCurrentUser(page);

    expect(response.status()).toBe(200);
  });

  test('logs out and invalidates the session', async ({ page }) => {
    const user = createTestUser();

    await registerUser(page, user);
    await loginUser(page, user);
    await logoutUser(page);

    await expect(
      page.getByText(user.name, { exact: true }),
    ).toHaveCount(0);

    const response = await getCurrentUser(page);

    expect(response.status()).toBe(401);

    await page.reload();

    await expect(
      page.getByRole('link', {
        name: 'ログイン',
        exact: true,
      }),
    ).toBeVisible();
  });

  test('logs in again after logging out', async ({ page }) => {
    const user = createTestUser();

    await registerUser(page, user);
    await loginUser(page, user);
    await logoutUser(page);
    await loginUser(page, user);

    const response = await getCurrentUser(page);

    expect(response.status()).toBe(200);
  });

  test('rejects an incorrect password', async ({ page }) => {
    const user = createTestUser();

    await registerUser(page, user);
    await fillLoginForm(page, user, 'IncorrectPassword123!');

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url() === `${API_URL}/login` &&
          response.request().method() === 'POST',
      ),
      page.getByRole('button', {
        name: 'Log in',
        exact: true,
      }).click(),
    ]);

    expect(response.status()).toBe(422);

    await expect(
      page.getByText(
        'メールアドレスまたはパスワードを確認してください。',
        { exact: true },
      ),
    ).toBeVisible();

    await expect(page).toHaveURL(/\/login$/);

    expect(
      (await getCurrentUser(page)).status(),
    ).toBe(401);
  });

  test('rejects a duplicate email address', async ({ page }) => {
    const user = createTestUser();

    await registerUser(page, user);
    await fillRegistrationForm(page, user);

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url() === `${API_URL}/register` &&
          response.request().method() === 'POST',
      ),
      page.getByRole('button', {
        name: 'Sign up',
        exact: true,
      }).click(),
    ]);

    expect(response.status()).toBe(422);

    await expect(
      page.getByLabel('Email address', { exact: true }),
    ).toHaveAttribute('aria-invalid', 'true');

    await expect(
      page.getByText('入力内容を確認してください。', {
        exact: true,
      }),
    ).toBeVisible();
  });

  test('rejects mismatched password confirmation', async ({ page }) => {
    const user = createTestUser();

    await fillRegistrationForm(
      page,
      user,
      'DifferentPassword123!',
    );

    const registrationRequests: string[] = [];

    page.on('request', (request) => {
      if (
        request.url() === `${API_URL}/register` &&
        request.method() === 'POST'
      ) {
        registrationRequests.push(request.url());
      }
    });

    await page.getByRole('button', {
      name: 'Sign up',
      exact: true,
    }).click();

    await expect(
      page.getByText('確認用パスワードが一致しません。', {
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.getByLabel('Confirm password', { exact: true }),
    ).toHaveAttribute('aria-invalid', 'true');

    expect(registrationRequests).toHaveLength(0);
  });

  test('rejects unauthenticated access to the user API', async ({ request }) => {
    const response = await request.get(`${API_URL}/api/user`, {
      headers: {
        Accept: 'application/json',
      },
    });

    expect(response.status()).toBe(401);
  });

  test('rejects unauthenticated access to the progress API', async ({ request }) => {
    const response = await request.get(`${API_URL}/api/progress`, {
      headers: {
        Accept: 'application/json',
      },
    });

    expect(response.status()).toBe(401);
  });
});
