import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const config = JSON.parse(readFileSync("vercel.json", "utf8"));
const headers = Object.fromEntries(
  config.headers[0].headers.map((header: { key: string; value: string }) => [
    header.key,
    header.value,
  ]),
);

test("CSP bloqueia script inline e envio a domínio externo sem quebrar o painel", async ({
  page,
}) => {
  await page.route("http://127.0.0.1:5173/", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      headers: { ...response.headers(), ...headers },
    });
  });
  await page.addInitScript(() => {
    (window as any).__violations = [];
    document.addEventListener("securitypolicyviolation", (event) =>
      (window as any).__violations.push(event.violatedDirective),
    );
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Explorar demonstração" }).click();
  await expect(
    page.getByRole("heading", { name: "Visão geral", exact: true }),
  ).toBeVisible();
  await page.locator(".recharts-pie-sector").first().waitFor();
  await page
    .getByRole("button", { name: "Adicionar gasto", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  const legitimateViolations = await page.evaluate(
    () => (window as any).__violations,
  );
  expect(legitimateViolations).toEqual([]);
  await page.evaluate(async () => {
    const script = document.createElement("script");
    script.textContent = "window.__xssProbe = true";
    document.body.appendChild(script);
    try {
      await fetch("https://example.invalid/security-check");
    } catch {}
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).__violations))
    .toContain("script-src-elem");
  expect(await page.evaluate(() => (window as any).__violations)).toContain(
    "connect-src",
  );
  expect(await page.evaluate(() => (window as any).__xssProbe)).toBeUndefined();
});
