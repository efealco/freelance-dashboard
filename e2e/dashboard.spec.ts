import { expect, test, type Page } from '@playwright/test';

/** Collects console errors and uncaught exceptions so every test can assert there were none. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto('./');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

test.describe('freelancer', () => {
  test('generates a demo proposal, edits it, and creates the project with draft invoices', async ({ page }) => {
    const errors = collectErrors(page);
    await signIn(page, 'freelancer@demo.dev', 'freelancer123');

    const writer = page.getByRole('region', { name: 'Proposal writer' });
    await expect(writer.getByText('Demo mode', { exact: true })).toBeVisible();
    await writer.getByRole('button', { name: 'Load sample brief' }).click();
    await writer.getByRole('button', { name: 'Generate proposal' }).click();

    const create = writer.getByRole('button', { name: 'Create project and draft invoices' });
    await expect(create).toBeVisible();
    await writer.locator('input[aria-label="Milestone 1 price"]').fill('1200');
    await create.click();

    await expect(writer.getByText(/as a lead, with \d+ draft invoices/)).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Acme Accounting project', exact: true }).first()).toBeVisible();
    await expect(page.getByRole('cell', { name: 'draft', exact: true })).toHaveCount(5);
    // Freelancers see one draft invoice per milestone (the sample brief has five).
    expect(errors).toEqual([]);
  });

  test('drafts a payment reminder for an overdue invoice and copies it', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const errors = collectErrors(page);
    await signIn(page, 'freelancer@demo.dev', 'freelancer123');

    await page.getByRole('button', { name: 'Draft reminder' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Editable.')).toBeVisible({ timeout: 30_000 });
    await expect(dialog.getByRole('textbox', { name: 'Email draft' })).toHaveValue(/Subject: .*i3/);

    await dialog.getByRole('button', { name: 'Copy to clipboard' }).click();
    await expect(dialog.getByRole('button', { name: 'Copied' })).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe('client', () => {
  test('asks the portal assistant about unpaid invoices and gets only its own data', async ({ page }) => {
    const errors = collectErrors(page);
    await signIn(page, 'client@demo.dev', 'client123');

    const log = page.getByRole('log', { name: 'Assistant conversation' });
    await page.getByRole('button', { name: 'Which invoices are unpaid?' }).click();
    await expect(log.getByText('get_invoices: 2 invoice(s)')).toBeVisible({ timeout: 30_000 });
    await expect(log.getByText(/i2/)).toBeVisible();

    // Another client's draft invoice is indistinguishable from a missing one.
    await page.getByLabel('Ask about your projects or invoices').fill('Show invoice i4');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(log.getByText('get_invoice: invoice i4 was not found', { exact: false })).toBeVisible({ timeout: 30_000 });
    await expect(log.getByText('4,000')).toHaveCount(0);

    // The client sees no proposal writer and no drafts.
    await expect(page.getByRole('region', { name: 'Proposal writer' })).toHaveCount(0);
    await expect(page.getByRole('cell', { name: 'draft', exact: true })).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe('settings', () => {
  test('usage is listed per call, live mode keeps the key in sessionStorage, and the theme toggles', async ({ page }) => {
    const errors = collectErrors(page);
    await signIn(page, 'freelancer@demo.dev', 'freelancer123');

    const writer = page.getByRole('region', { name: 'Proposal writer' });
    await writer.getByRole('button', { name: 'Load sample brief' }).click();
    await writer.getByRole('button', { name: 'Generate proposal' }).click();
    await expect(writer.getByRole('button', { name: 'Create project and draft invoices' })).toBeVisible();

    await page.getByRole('link', { name: 'AI settings and usage' }).click();
    await expect(page.getByRole('heading', { name: 'AI settings' })).toBeVisible();
    const usage = page.getByRole('table', { name: 'AI usage per call' });
    await expect(usage).toContainText('Proposal');
    await expect(usage).toContainText('Demo (simulated)');

    await page.getByRole('radio', { name: /Live/ }).check();
    await page.getByLabel('Anthropic API key').fill('sk-ant-e2e-placeholder');
    await page.getByRole('button', { name: 'Save for this tab' }).click();
    await expect(page.getByText('Key saved for this tab only.')).toBeVisible();

    const storage = await page.evaluate(() => ({
      session: window.sessionStorage.getItem('freelance-dashboard:ai-key'),
      local: Object.keys(window.localStorage).some((k) => (window.localStorage.getItem(k) ?? '').includes('sk-ant-e2e')),
    }));
    expect(storage).toEqual({ session: 'sk-ant-e2e-placeholder', local: false });

    // Theme: system -> light -> dark.
    await page.getByRole('button', { name: /Theme: System/ }).click();
    await page.getByRole('button', { name: /Theme: Light/ }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    expect(errors).toEqual([]);
  });
});
