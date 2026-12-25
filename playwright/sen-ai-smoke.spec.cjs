const { test, expect } = require('@playwright/test');

test('SEN AI workspace homepage loads', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/SEN AI/i);
  await expect(page.locator('body')).toContainText('SEN AI');
  // The dashboard shell is session-gated; verify its sign-in form is present without logging in.
  await expect(page.locator('#authForm')).toHaveCount(1);
  await expect(page.locator('#authTitle')).toHaveText('Sign in to SEN AI');
});

test('developer tools page loads all six utilities', async ({ page }) => {
  await page.goto('/dev-tools.html');
  await expect(page).toHaveTitle(/Developer Tools/i);
  await expect(page.locator('#toolNav [data-tool]')).toHaveCount(6);
  await expect(page.locator('#work')).toContainText('JSON Formatter');
});

test('JSON formatter formats valid JSON and reports invalid JSON', async ({ page }) => {
  await page.goto('/dev-tools.html');
  await page.locator('#src').fill('{"name":"SEN AI","ready":true}');
  await page.locator('#format').click();
  await expect(page.locator('#out')).toHaveAttribute('data-ok', 'true');
  await expect(page.locator('#out')).toContainText('"name": "SEN AI"');

  await page.locator('#src').fill('{broken');
  await page.locator('#format').click();
  await expect(page.locator('#out')).toHaveAttribute('data-ok', 'false');
  await expect(page.locator('#out')).toContainText('Invalid JSON');
});

test('URL encoder and decoder work in the browser', async ({ page }) => {
  await page.goto('/dev-tools.html');
  await page.locator('[data-tool="url"]').click();
  await page.locator('#src').fill('hello world&x=1');
  await page.locator('#encode').click();
  await expect(page.locator('#out')).toHaveText('hello%20world%26x%3D1');
  await page.locator('#src').fill('hello%20world%26x%3D1');
  await page.locator('#decode').click();
  await expect(page.locator('#out')).toHaveText('hello world&x=1');
});

test('browser-side SHA-256 hash matches the known test vector', async ({ page }) => {
  await page.goto('/dev-tools.html');
  await page.locator('[data-tool="hash"]').click();
  await page.locator('#src').fill('abc');
  await page.locator('#algo').selectOption('SHA-256');
  await page.locator('#generate').click();
  await expect(page.locator('#out')).toHaveText(
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
});
