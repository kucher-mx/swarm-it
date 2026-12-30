// Reading fixture only. The lab does not ship a browser or a running app.
import { test, expect } from '@playwright/test'

test('adds a product to favourites', async ({ page }) => {
  await page.goto('/catalog')
  await page.getByRole('button', { name: 'Зберегти' }).click()
  await page.waitForTimeout(2000)
  await expect(page.getByText('Збережено')).toBeVisible()
})
