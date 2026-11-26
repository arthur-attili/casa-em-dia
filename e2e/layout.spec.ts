import { expect, test } from "@playwright/test";

test("mantém navegação e formulários utilizáveis sem transbordamento", async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Explorar demonstração" }).click();
  await page.screenshot({
    path: `preview-${testInfo.project.name}.png`,
    fullPage: true,
  });
  const nav = page.getByRole("navigation", {
    name:
      testInfo.project.name === "mobile"
        ? "Navegação no celular"
        : "Navegação principal",
    exact: true,
  });
  for (const name of ["Lançamentos", "Economia", "Nossa casa", "Visão geral"]) {
    await nav.getByRole("button", { name, exact: true }).click();
    await expect(
      page.getByRole("heading", { level: 1, name, exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
  await page
    .getByRole("button", { name: "Adicionar gasto", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Valor (R$)").fill("1,999");
  await dialog.getByRole("button", { name: "Salvar gasto" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  if (testInfo.project.name === "mobile") {
    await page.setViewportSize({ width: 320, height: 720 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: "preview-320.png", fullPage: true });
  }
  expect(errors).toEqual([]);
});
