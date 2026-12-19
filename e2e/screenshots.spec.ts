import path from 'node:path';
import { expect, test } from '@playwright/test';

// Regenerates README screenshots: `UPDATE_SCREENSHOTS=1 npm run e2e -- e2e/screenshots.spec.ts`.
test.skip(!process.env.UPDATE_SCREENSHOTS, 'set UPDATE_SCREENSHOTS=1 to regenerate docs screenshots');

test.describe('proposal screenshot', () => {
  test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });

  test('proposal writer with a generated proposal', async ({ page }) => {
    await page.goto('./');
    await page.getByLabel('Email').fill('freelancer@demo.dev');
    await page.getByLabel('Password').fill('freelancer123');
    await page.getByRole('button', { name: 'Log in' }).click();

    const writer = page.getByRole('region', { name: 'Proposal writer' });
    await writer.scrollIntoViewIfNeeded();
    await writer.getByRole('button', { name: 'Load sample brief' }).click();
    await writer.getByRole('button', { name: 'Generate proposal' }).click();
    await expect(writer.getByRole('button', { name: 'Create project and draft invoices' })).toBeVisible();
    await writer.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(process.cwd(), 'docs', 'ai-proposal.png') });
  });
});

test.describe('dashboard screenshot', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('freelancer dashboard', async ({ page }) => {
    await page.goto('./');
    await page.getByLabel('Email').fill('freelancer@demo.dev');
    await page.getByLabel('Password').fill('freelancer123');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('region', { name: 'Proposal writer' })).toBeVisible();
    await page.screenshot({ path: path.join(process.cwd(), 'docs', 'screenshot.png') });
  });
});
