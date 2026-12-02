import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';

test.describe('Personal Expense Tracker - Real Browser OPFS & E2E Flows', () => {
  test('complete local-first lifecycle: dashboard, transactions, budgets, analytics, backup/restore, theme, and mobile layout', async ({
    page,
  }, testInfo) => {
    await page.goto('/');

    // 1. Direct to Dashboard with ₹0.00 initial balance (no login)
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect(page.getByText('Available Balance (All-Time)')).toBeVisible();
    await expect(page.locator('.kpi-value').first()).toHaveText('₹0.00');

    // 2. Quick Add Income (₹10,000.00)
    await page.getByRole('button', { name: 'Quick Add Transaction' }).first().click();
    await page.getByLabel(/Transaction Type/i).selectOption('income');
    await page.getByLabel(/Amount/i).fill('10000');
    await page.getByLabel(/Description/i).fill('Monthly Salary');
    await page.getByRole('dialog').getByRole('button', { name: 'Add Transaction' }).click();

    await expect(page.locator('.kpi-value').first()).toHaveText('₹10,000.00');

    // Add Expense via Expenses page + custom category
    await page.getByRole('button', { name: 'Expenses', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Expenses', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Manage Categories' }).click();
    await page.getByLabel(/New Custom Expense Category/i).fill('Pet Care');
    await page.getByRole('dialog').getByRole('button', { name: 'Add' }).click();
    await expect(page.getByRole('dialog').getByText('Pet Care')).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();

    await page.getByRole('button', { name: 'Add Expense' }).first().click();
    const expDialog1 = page.getByRole('dialog');
    await expDialog1.getByLabel(/Amount/i).fill('4200.50');
    await expDialog1.getByLabel(/Category/i).selectOption({ label: 'Pet Care' });
    await expDialog1.getByLabel(/Description/i).fill('Vet Visit');
    await expDialog1.getByRole('button', { name: 'Add Transaction' }).click();

    await expect(page.getByText('Vet Visit', { exact: true })).toBeVisible();

    // 3. Configure Budget & verify threshold alert
    await page.getByRole('button', { name: 'Budgets', exact: true }).click();
    await page.getByRole('button', { name: 'Set Overall Budget' }).first().click();
    await page.getByLabel(/Monthly Limit/i).fill('5000');
    await page.getByRole('dialog').getByRole('button', { name: 'Save Budget' }).click();

    await expect(page.getByText('80%+ Warning')).toBeVisible();
    await expect(page.getByText('₹799.50 remaining')).toBeVisible();

    // 4. Verify Analytics savings & custom date range
    await page.getByRole('button', { name: 'Analytics', exact: true }).click();
    await expect(page.getByText('₹5,799.50')).toBeVisible(); // 10000 - 4200.50
    await expect(page.getByText('58.0%')).toBeVisible();

    // 5. Backup & Restore: export .db, export .csv, reject invalid file, restore valid .db
    await page.getByRole('button', { name: 'Backup & Restore', exact: true }).click();

    const dbDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export Database Backup (.db)' }).click();
    const dbDownload = await dbDownloadPromise;
    expect(dbDownload.suggestedFilename()).toMatch(/\.db$/);
    const dbBackupPath = path.join(testInfo.outputDir, dbDownload.suggestedFilename());
    await dbDownload.saveAs(dbBackupPath);

    await expect(page.locator('.kpi-value').first()).not.toHaveText('Never');

    const csvDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export Transactions as CSV' }).click();
    const csvDownload = await csvDownloadPromise;
    expect(csvDownload.suggestedFilename()).toMatch(/\.csv$/);

    // Invalid file rejection test
    const badFilePath = path.join(testInfo.outputDir, 'invalid-backup.txt');
    await fs.writeFile(badFilePath, 'not a sqlite file');
    await page.getByLabel('Select SQLite backup file').setInputFiles(badFilePath);
    await expect(page.getByRole('alert').getByText(/not a valid SQLite/i)).toBeVisible();

    // Add extra transaction, then restore earlier .db backup and verify extra tx disappears
    await page.getByRole('button', { name: 'Expenses', exact: true }).click();
    await page.getByRole('button', { name: 'Add Expense' }).first().click();
    const expDialog2 = page.getByRole('dialog');
    await expDialog2.getByLabel(/Amount/i).fill('999');
    await expDialog2.getByLabel(/Description/i).fill('Temporary Expense To Wipe');
    await expDialog2.getByRole('button', { name: 'Add Transaction' }).click();
    await expect(page.getByText('Temporary Expense To Wipe', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Backup & Restore', exact: true }).click();
    await page.getByLabel('Select SQLite backup file').setInputFiles(dbBackupPath);
    await expect(page.getByRole('dialog', { name: /Replace Current Database/i })).toBeVisible();
    await page.getByRole('button', { name: 'Yes, Replace Database' }).click();
    await expect(page.getByText('Your database has been restored safely.')).toBeVisible();

    await page.getByRole('button', { name: 'Expenses', exact: true }).click();
    await expect(page.getByText('Vet Visit', { exact: true })).toBeVisible();
    await expect(page.getByText('Temporary Expense To Wipe', { exact: true })).toHaveCount(0);

    // 6. Theme persistence across reload + OPFS persistence check
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByRole('button', { name: 'Dark', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.getByRole('button', { name: 'Dashboard', exact: true }).click();
    await expect(page.locator('.kpi-value').first()).toHaveText('₹5,799.50');

    // 7. Mobile viewport responsiveness (360px width, zero horizontal overflow)
    await page.setViewportSize({ width: 360, height: 800 });
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);
  });

  test('detects concurrent second tab and renders clear lock notice', async ({
    context,
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    const secondTab = await context.newPage();
    await secondTab.goto('/');
    await expect(
      secondTab.getByRole('heading', { name: 'Already Open in Another Tab' })
    ).toBeVisible();
    await secondTab.close();
  });
});
