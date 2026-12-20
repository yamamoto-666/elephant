import { randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';

export const API_URL = 'http://127.0.0.1:8001';

export type TestUser = {
  name: string;
  email: string;
  password: string;
};

export function createTestUser(): TestUser {
  const id = randomUUID();

  return {
    name: `E2E User ${id.slice(0, 8)}`,
    email: `e2e-${id}@example.com`,
    password: 'ElephantE2E123!',
  };
}

export async function fillRegistrationForm(
  page: Page,
  user: TestUser,
  confirmation = user.password,
) {
  await page.goto('/register');

  await expect(
    page.getByRole('heading', {
      name: 'Create your account',
    }),
  ).toBeVisible();

  await page.getByLabel('Name', { exact: true }).fill(user.name);
  await page.getByLabel('Email address', { exact: true }).fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByLabel('Confirm password', { exact: true }).fill(confirmation);
}

export async function registerUser(
  page: Page,
  user: TestUser,
) {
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

  expect(response.ok()).toBeTruthy();

  await expect(
    page.getByText(
      'アカウントを作成しました。ログインして学習を始めましょう。',
      { exact: true },
    ),
  ).toBeVisible();
}

export async function fillLoginForm(
  page: Page,
  user: TestUser,
  password = user.password,
) {
  await page.goto('/login');

  await expect(
    page.getByRole('heading', { name: 'Welcome back!' }),
  ).toBeVisible();

  await page.getByLabel('Email Address', { exact: true }).fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(password);
}

export async function loginUser(
  page: Page,
  user: TestUser,
) {
  await fillLoginForm(page, user);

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

  expect(response.ok()).toBeTruthy();

  await expect(page).toHaveURL(/\/courses$/);

  const currentUserResponse = await getCurrentUser(page);

  expect(currentUserResponse.status()).toBe(200);

  const currentUser = await currentUserResponse.json();

  expect(currentUser).toMatchObject({
    name: user.name,
    email: user.email,
  });
}

export async function logoutUser(page: Page) {
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url() === `${API_URL}/logout` &&
        response.request().method() === 'POST',
    ),
    page.getByRole('button', {
      name: 'ログアウト',
      exact: true,
    }).click(),
  ]);

  expect(response.ok()).toBeTruthy();

  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole('link', {
      name: 'ログイン',
      exact: true,
    }),
  ).toBeVisible();
}

export async function getCurrentUser(page: Page) {
  return page.request.get(`${API_URL}/api/user`, {
    headers: {
      Accept: 'application/json',
      Origin: 'http://127.0.0.1:3001',
      Referer: 'http://127.0.0.1:3001/',
    },
  });
}

const statefulHeaders = {
  Accept: 'application/json',
  Origin: 'http://127.0.0.1:3001',
  Referer: 'http://127.0.0.1:3001/',
};

export async function authenticatedGet(
  page: Page,
  path: string,
) {
  return page.request.get(`${API_URL}${path}`, {
    headers: statefulHeaders,
  });
}

export async function authenticatedPost(
  page: Page,
  path: string,
  data: Record<string, unknown> = {},
) {
  const csrfResponse = await page.request.get(
    `${API_URL}/sanctum/csrf-cookie`,
    {
      headers: statefulHeaders,
    },
  );

  expect(csrfResponse.ok()).toBeTruthy();

  const cookies = await page.context().cookies(API_URL);

  const csrfCookie = cookies.find(
    (cookie) => cookie.name === 'XSRF-TOKEN',
  );

  if (!csrfCookie) {
    throw new Error('XSRF-TOKEN cookie was not found.');
  }

  return page.request.post(`${API_URL}${path}`, {
    headers: {
      ...statefulHeaders,
      'Content-Type': 'application/json',
      'X-XSRF-TOKEN': decodeURIComponent(csrfCookie.value),
    },
    data,
  });
}
