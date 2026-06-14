import { test, expect } from '@playwright/test';

test('Переход в онлайн режим работает', async ({ page }) => {
  await page.goto('http://127.0.0.1:5000/');

  await page.getByRole('button', { name: 'Онлайн режим' }).click();

  await expect(page.getByText('Стоп')).toBeVisible();
  await expect(page.getByText('Сохранить в историю')).toBeVisible();
  await expect(page.getByText('Экспорт CSV')).toBeVisible();
});
