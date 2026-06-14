import { test, expect } from '@playwright/test';

test('После загрузки нормального CSV отображается результат анализа без аномалий', async ({ page }) => {
  await page.goto('http://127.0.0.1:5000/');

  await page.setInputFiles('input[type="file"]', 'test-data/valid_normal.csv');

  await expect(page.locator('body')).toContainText('Файл: valid_normal.csv');
  await expect(page.locator('body')).toContainText('Нормальный режим');
  await expect(page.locator('body')).toContainText('Аномалий: 0');
  await expect(page.locator('body')).toContainText('Экспорт CSV');
});
