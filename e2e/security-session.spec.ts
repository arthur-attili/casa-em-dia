import { expect, test } from "@playwright/test";

const origin = "https://uvmmmhpiheifvifmugmk.supabase.co";
const storageKey = "sb-uvmmmhpiheifvifmugmk-auth-token";
const session = (id: string) => ({
  access_token: `test-token-${id}`,
  refresh_token: `test-refresh-${id}`,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  expires_in: 3600,
  token_type: "bearer",
  user: {
    id,
    aud: "authenticated",
    role: "authenticated",
    email: `${id}@example.invalid`,
    app_metadata: { provider: "email" },
    user_metadata: {},
    created_at: "2026-11-01T00:00:00Z",
  },
});
test("trocar de conta limpa dados e modal anteriores mesmo se a próxima leitura falhar", async ({
  page,
}) => {
  await page.addInitScript(
    ({ key, value }) => localStorage.setItem(key, JSON.stringify(value)),
    { key: storageKey, value: session("A") },
  );
  await page.route(`${origin}/**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.includes("/rest/v1/")) {
      const isB =
        route.request().headers()["authorization"] === "Bearer test-token-B";
      if (isB) {
        await route.fulfill({
          status: 403,
          json: { message: "Access denied" },
        });
        return;
      }
      const table = url.pathname.split("/").at(-1);
      const row =
        table === "household_members"
          ? [
              {
                household_id: "house-A",
                user_id: "A",
                display_name: "Ana privada",
              },
            ]
          : table === "households"
            ? { id: "house-A", name: "Casa privada A", owner_id: "A" }
            : table === "entries"
              ? [
                  {
                    id: "entry-A",
                    household_id: "house-A",
                    created_by: "A",
                    type: "expense",
                    amount_cents: 12345,
                    date: new Date().toISOString().slice(0, 10),
                    category: "Mercado",
                    description: "Despesa confidencial A",
                  },
                ]
              : [];
      await route.fulfill({ status: 200, json: row });
    } else if (url.pathname.includes("/auth/v1/user"))
      await route.fulfill({ status: 200, json: session("A").user });
    else await route.fulfill({ status: 200, json: {} });
  });
  await page.goto("/");
  await expect(
    page.getByText("Despesa confidencial A", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("row")
    .filter({ hasText: "Despesa confidencial A" })
    .getByRole("button", { name: "Editar", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.evaluate(
    ({ key, value }) => {
      localStorage.setItem(key, JSON.stringify(value));
      const channel = new BroadcastChannel(key);
      channel.postMessage({ event: "SIGNED_IN", session: value });
      channel.close();
    },
    { key: storageKey, value: session("B") },
  );
  await expect(
    page.getByRole("heading", { name: "Vamos organizar a casa." }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByText("Despesa confidencial A", { exact: true }),
  ).toHaveCount(0);
  await expect(page.getByText("Casa privada A", { exact: true })).toHaveCount(
    0,
  );
});

test("resposta de gravação de A que chega depois da troca não aparece na casa B", async ({
  page,
}) => {
  let release!: () => void;
  const responseGate = new Promise<void>((done) => {
    release = done;
  });
  let writePending = false;
  let switched = false;
  const oldRequestsAfterSwitch: string[] = [];
  await page.addInitScript(
    ({ key, value }) => localStorage.setItem(key, JSON.stringify(value)),
    { key: storageKey, value: session("A") },
  );
  await page.route(`${origin}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const actor =
      request.headers()["authorization"] === "Bearer test-token-B" ? "B" : "A";
    if (url.pathname.includes("/rest/v1/")) {
      const table = url.pathname.split("/").at(-1);
      if (switched && actor === "A") oldRequestsAfterSwitch.push(url.pathname);
      if (request.method() === "POST" && table === "entries") {
        writePending = true;
        const input = request.postDataJSON();
        await responseGate;
        await route.fulfill({
          status: 201,
          json: { ...input, id: "late-entry-A" },
        });
        return;
      }
      const home = `house-${actor}`;
      const row =
        table === "household_members"
          ? [{ household_id: home, user_id: actor, display_name: actor }]
          : table === "households"
            ? { id: home, name: `Casa ${actor}`, owner_id: actor }
            : [];
      await route.fulfill({ status: 200, json: row });
    } else await route.fulfill({ status: 200, json: {} });
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Visão geral", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Adicionar gasto", exact: true })
    .click();
  await page.getByRole("dialog").getByLabel("Valor (R$)").fill("99,90");
  await page
    .getByRole("dialog")
    .getByLabel("Descrição (opcional)")
    .fill("Segredo da conta A");
  const writeResponse = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url().includes("/rest/v1/entries"),
  );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Salvar gasto" })
    .click();
  await expect.poll(() => writePending).toBe(true);
  switched = true;
  await page.evaluate(
    ({ key, value }) => {
      localStorage.setItem(key, JSON.stringify(value));
      const channel = new BroadcastChannel(key);
      channel.postMessage({ event: "SIGNED_IN", session: value });
      channel.close();
    },
    { key: storageKey, value: session("B") },
  );
  await expect(page.locator(".house-switcher strong")).toHaveText("Casa B");
  release();
  await writeResponse;
  await page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ),
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // Aguarda a resposta de A terminar para verificar seu efeito no estado atual.
  await expect
    .poll(() => page.getByTestId("expenses-value").textContent())
    .toContain("0,00");
  await page
    .getByRole("button", { name: "Adicionar gasto", exact: true })
    .click();
  await expect(
    page.getByRole("dialog").getByLabel("Descrição (opcional)"),
  ).toHaveValue("");
  expect(oldRequestsAfterSwitch).toEqual([]);
  await expect(
    page.getByText("Segredo da conta A", { exact: true }),
  ).toHaveCount(0);
});
