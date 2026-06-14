import { test, expect } from '@playwright/test';

test('Главная страница открывается и содержит основные элементы', async ({ page }) => {
  await page.goto('http://127.0.0.1:5000/');

  await expect(page).toHaveTitle(/Мониторинг вибрации/i);

  await expect(page.getByText('Мониторинг вибрации шпиндельного узла')).toBeVisible();
  await expect(page.getByRole('button', { name: 'История' })).toBeVisible();

  await expect(page.getByRole('button', { name: 'Загрузка файла' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Онлайн режим' })).toBeVisible();

  await expect(page.getByText('Перетащите CSV-файл с данными вибрации сюда')).toBeVisible();
  await expect(page.getByText('Выбрать файл')).toBeVisible();
});
