import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
test("public landing fits target widths, persists locale/theme, and opens auth", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  mkdirSync("screenshots", { recursive: true });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Сабаққа");
  for (const width of [320,375,390,768,1024,1440,1920]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (width === 390 || width === 1440) await page.screenshot({ path: `screenshots/landing-kk-${width}.png`, fullPage: true });
  }
  await page.getByRole("button", { name: "RU", exact: true }).click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Меньше рутины");
  await page.getByRole("button", { name: "Сменить тему" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.screenshot({ path: "screenshots/landing-ru-dark-1440.png", fullPage: true });
  await page.getByRole("link", { name: "Начать бесплатно", exact: true }).first().click();
  await expect(page).toHaveURL(/\/register/);
  await expect(page.locator('input[autocomplete="name"]')).toBeVisible();
  await page.getByRole("button", { name: "Показать пароль" }).click();
  await expect(page.locator('input[autocomplete="new-password"]')).toHaveAttribute("type", "text");
  await page.setViewportSize({ width: 320, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: "screenshots/register-ru-320.png", fullPage: true });
  expect(errors).toEqual([]);
});
test("public metadata and health work without configuration; private routes fail closed", async ({ request, page }) => {
  for (const path of ["/robots.txt","/sitemap.xml","/manifest.webmanifest","/icon.svg","/api/health"]) expect((await request.get(path)).status()).toBe(200);
  expect((await request.get("/api/health")).headers()["cache-control"]).toBe("no-store");
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /");
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
  for (const path of ["/settings","/support","/planner","/open-lesson","/presentation","/tasks","/questions","/ai-chat","/image-generator","/workspace","/projects","/admin"]) {
    const response = await request.get(path, {maxRedirects:0});
    expect([307,308]).toContain(response.status());
    expect(response.headers().location).toContain("/login");
  }
  for (const path of ["/api/account","/api/workspace/documents","/api/support/conversations","/api/ai/conversations","/api/notifications","/api/admin/overview"]) {
    expect([401,503]).toContain((await request.get(path)).status());
  }
  expect([401,503]).toContain((await request.post("/api/ai/generate", { data: {} })).status());
});
