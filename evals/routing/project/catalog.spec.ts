import { expect, test } from '@playwright/test'

test('save a catalog item', async ({ page }) => {
  await page.goto('/catalog')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('status')).toHaveText('Saved')
})
