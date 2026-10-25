import { expect, type Locator, type Page } from "@playwright/test";

/** Compare actual rendered coordinates, so a letterboxed SVG cannot pass. */
export async function expectFullWidthChart(page: Page, chart: Locator) {
  await expect(chart).toBeVisible();
  await chart.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      chart.evaluate((svg: SVGSVGElement) => {
        const width = svg.getBoundingClientRect().width;
        return Math.abs(svg.viewBox.baseVal.width - width);
      }),
    )
    .toBeLessThan(2);
  const geometry = await chart.evaluate((svg: SVGSVGElement) => {
    const grid = svg.querySelector<SVGLineElement>(".v3-chart-gridline")!;
    const matrix = svg.getScreenCTM()!;
    const left = new DOMPoint(
      grid.x1.baseVal.value,
      grid.y1.baseVal.value,
    ).matrixTransform(matrix);
    const right = new DOMPoint(
      grid.x2.baseVal.value,
      grid.y2.baseVal.value,
    ).matrixTransform(matrix);
    return {
      left: left.x,
      right: right.x,
      y: left.y + 30,
      width: svg.getBoundingClientRect().width,
    };
  });
  expect((geometry.right - geometry.left) / geometry.width).toBeGreaterThan(
    0.75,
  );
  for (const fraction of [0.15, 0.5, 0.85]) {
    const x = geometry.left + (geometry.right - geometry.left) * fraction;
    await page.mouse.move(x, geometry.y);
    await expect
      .poll(() =>
        chart.evaluate((svg: SVGSVGElement) => {
          const line = svg.querySelector<SVGLineElement>(
            'line[class*="crosshair"]',
          );
          if (!line) return null;
          return new DOMPoint(line.x1.baseVal.value, 0).matrixTransform(
            svg.getScreenCTM()!,
          ).x;
        }),
      )
      .not.toBeNull();
    const crosshair = await chart.evaluate((svg: SVGSVGElement) => {
      const line = svg.querySelector<SVGLineElement>(
        'line[class*="crosshair"]',
      )!;
      return new DOMPoint(line.x1.baseVal.value, 0).matrixTransform(
        svg.getScreenCTM()!,
      ).x;
    });
    // Daily fixture has 30 points. Hover snaps to its nearest actual data point.
    expect(Math.abs(crosshair - x)).toBeLessThan(
      (geometry.right - geometry.left) / 29 / 2 + 2,
    );
  }
  const group = chart.locator("..");
  await group.focus();
  await page.keyboard.press("Home");
  await expect
    .poll(() => chart.locator('line[class*="crosshair"]').getAttribute("x1"))
    .toBe("50");
  await page.keyboard.press("End");
}
