import { test, expect } from '@playwright/test';

test('Успешная загрузка валидного CSV файла', async ({ page }) => {
  await page.goto('http://127.0.0.1:5000/');

  await page.setInputFiles('input[type="file"]', 'test-data/valid_normal.csv');

  await expect(page.locator('body')).toContainText('valid_normal.csv');
});
