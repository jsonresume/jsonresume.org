import { expect, test } from '@playwright/test';

const email = process.env['MOCKATOO_TEST_EMAIL'];
const password = process.env['MOCKATOO_TEST_PASSWORD'];

test('GitHub sign-in reaches Mockatoo without credentials', async ({
  page,
}) => {
  await page.goto('/signin');
  await page.getByRole('link', { name: /Continue with GitHub/ }).click();
  await expect(page).toHaveURL(
    /app\.mockatoo\.globalunderdog\.com\/login\?next=/
  );
  await expect(page.locator('#email')).toBeVisible();
});

test('GitHub sign-in completes through Mockatoo', async ({ page }) => {
  test.skip(
    !email || !password,
    'Mockatoo test credentials are not configured'
  );
  await page.goto('/signin');
  await page.getByRole('link', { name: /Continue with GitHub/ }).click();
  await page.locator('#email').fill(email as string);
  await page.locator('#password').fill(password as string);
  await page.getByRole('button', { name: 'Log in with password' }).click();
  await page.getByRole('button', { name: 'Authorize' }).click();
  await expect(page).toHaveURL(/http:\/\/localhost:5299\/(?!signin)/);
});
