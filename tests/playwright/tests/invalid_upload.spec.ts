import { test, expect } from '@playwright/test';

test('Загрузка TXT вместо CSV показывает ошибку', async ({ page }) => {
  await page.goto('http://127.0.0.1:5000/');

  await page.setInputFiles('input[type="file"]', 'test-data/invalid_not_csv.txt');

  await expect(page.locator('body')).toContainText('Поддерживаются только CSV-файлы.');
});