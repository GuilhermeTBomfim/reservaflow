import { expect, type Locator, type Page } from "@playwright/test";

export async function expectResponsive(page: Page, content: Locator) {
  const viewport = page.viewportSize();
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(content, `conteúdo visível a ${width}px`).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
  }
  if (viewport) await page.setViewportSize(viewport);
}
