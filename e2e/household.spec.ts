import { expect, test } from "@playwright/test";

test("registra, edita e exclui gasto, preserva dados e muda o mês", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Explorar demonstração" }).click();
  await expect(
    page.getByRole("heading", { name: "Visão geral" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Adicionar gasto", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Valor (R$)").fill("123,45");
  await dialog.getByLabel("Categoria").selectOption("Mercado");
  await dialog.getByLabel("Descrição (opcional)").fill("Compra de teste");
  await dialog.getByRole("button", { name: "Salvar gasto" }).click();
  await expect(dialog).not.toBeVisible();
  const row = page.getByRole("row").filter({ hasText: "Compra de teste" });
  await expect(row).toContainText("123,45");
  await row.getByRole("button", { name: "Editar" }).click();
  await dialog.getByLabel("Valor (R$)").fill("99,90");
  await dialog.getByRole("button", { name: "Salvar gasto" }).click();
  await expect(row).toContainText("99,90");
  await page.reload();
  await page.getByRole("button", { name: "Explorar demonstração" }).click();
  await expect(
    page.getByRole("row").filter({ hasText: "Compra de teste" }),
  ).toContainText("99,90");
  await page
    .getByRole("row")
    .filter({ hasText: "Compra de teste" })
    .getByRole("button", { name: "Editar" })
    .click();
  await dialog.getByRole("button", { name: "Excluir lançamento" }).click();
  await dialog.getByRole("button", { name: "Confirmar exclusão" }).click();
  await expect(
    page.getByRole("row").filter({ hasText: "Compra de teste" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Próximo mês" }).click();
  await expect(page.getByText("Nenhum lançamento neste mês.")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("registra renda e reserva separadamente e permite configurar a meta", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Explorar demonstração" }).click();
  await page.getByRole("button", { name: "Próximo mês" }).click();
  await page
    .getByRole("button", { name: "Adicionar renda", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Valor (R$)").fill("1000");
  await dialog.getByRole("button", { name: "Salvar renda" }).click();
  await expect(page.getByTestId("income-value")).toContainText("1.000,00");
  await page
    .getByRole("button", { name: "Guardar dinheiro", exact: true })
    .click();
  await dialog.getByLabel("Valor (R$)").fill("200");
  await dialog.getByRole("button", { name: "Salvar reserva" }).click();
  await expect(page.getByTestId("saved-value")).toContainText("200,00");
  await expect(page.getByTestId("available-value")).toContainText("800,00");
  await expect(page.getByTestId("expenses-value")).toContainText("0,00");
  await page.getByRole("button", { name: "Definir meta" }).click();
  await dialog.getByLabel("Meta (R$)").fill("400");
  await dialog.getByRole("button", { name: "Salvar meta" }).click();
  await expect(page.getByText("50% da meta")).toBeVisible();
});
