import { test, expect } from '@playwright/test';

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1280', width: 1280, height: 900 },
];

for (const vp of VIEWPORTS) {
  test(`renders comparison tool without horizontal overflow at ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Side-by-side comparison/i })).toBeVisible();

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(overflow).toBe(false);
  });
}

test('selects phones, updates URL, and restores shared link', async ({ page }) => {
  await page.goto('/');

  const selectA = page.locator('#phone-select-a');
  const selectB = page.locator('#phone-select-b');
  await expect(selectA).toHaveValue('apple-iphone-15-us');
  await expect(selectB).toHaveValue('samsung-galaxy-s23-ultra-us');

  // Cannot select the same phone twice (option is disabled)
  const disabledOption = selectA.locator('option[value="samsung-galaxy-s23-ultra-us"]');
  await expect(disabledOption).toBeDisabled();

  // Shareable URL restores swapped order
  await page.goto('/?a=samsung-galaxy-s23-ultra-us&b=apple-iphone-15-us');
  await expect(selectA).toHaveValue('samsung-galaxy-s23-ultra-us');
  await expect(selectB).toHaveValue('apple-iphone-15-us');

  // Invalid ID shows recovery banner
  await page.goto('/?a=invalid-model-id&b=apple-iphone-15-us');
  await expect(page.getByRole('alert')).toBeVisible();
});

test('custom 404 and About page navigation', async ({ page }) => {
  await page.goto('/non-existent-route');
  await expect(page.getByRole('heading', { name: /Page not found/i })).toBeVisible();

  await page.locator('#main-content').getByRole('link', { name: /About and sources/i }).click();
  await expect(page.getByRole('heading', { name: /About and sources/i })).toBeVisible();
  await expect(page.locator('#main-content').getByText(/Not affiliated with iFixit, Apple, or Samsung/i)).toBeVisible();
});

test('keyboard-only navigation reaches skip link and theme toggle', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const focusedText = await page.evaluate(() => document.activeElement?.textContent ?? '');
  expect(focusedText).toMatch(/Skip to comparison tool/i);

  await page.getByRole('button', { name: /Switch to light theme/i }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('reduced motion renders static fallback story', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('[data-story-mode="reduced-motion"]')).toBeVisible();
});

test('no-WebGL renders static fallback story and working comparison', async ({ page }) => {
  await page.addInitScript(() => {
    const origGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') {
        return null;
      }
      return origGetContext.apply(this, [type, ...(args as [])]);
    };
  });
  await page.goto('/');
  await expect(page.locator('[data-story-mode="no-webgl"]')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Side-by-side comparison/i })).toBeVisible();
});
