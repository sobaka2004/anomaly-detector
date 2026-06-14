import { test, expect } from '@playwright/test';

test('После загрузки CSV с аномалиями отображается аномальное состояние', async ({ page }) => {
  await page.goto('http://127.0.0.1:5000/');

  await page.setInputFiles('input[type="file"]', 'test-data/valid_with_anomalies.csv');
  await expect(page.locator('body')).toContainText('Файл: valid_with_anomalies.csv');
  await expect(page.locator('body')).toContainText('Авария');
  await expect(page.locator('body')).toContainText('Аномалий: 2');
  await expect(page.locator('body')).toContainText('Экспорт CSV');
});
