import { test, expect } from "@playwright/test";

test("cadastro exige 12 caracteres e não mantém a senha após a resposta", async ({
  page,
}) => {
  let signupRequests = 0;
  await page.route(
    "https://uvmmmhpiheifvifmugmk.supabase.co/auth/v1/signup**",
    async (route) => {
      signupRequests++;
      await route.fulfill({
        status: 200,
        json: {
          id: "fictitious-user",
          aud: "authenticated",
          email: "security@example.invalid",
          app_metadata: {},
          user_metadata: {},
          identities: [],
          created_at: "2026-11-26T00:00:00Z",
        },
      });
    },
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();
  await page
    .getByLabel("E-mail", { exact: true })
    .fill("security@example.invalid");
  const password = page.getByLabel("Senha", { exact: true });
  await password.fill("Abcdefg1234");
  await page
    .getByRole("button", { name: "Criar minha conta", exact: true })
    .click();
  expect(
    await password.evaluate(
      (element: HTMLInputElement) => element.validity.tooShort,
    ),
  ).toBe(true);
  expect(signupRequests).toBe(0);
  await password.fill("Abcdefgh1234");
  await page
    .getByRole("button", { name: "Criar minha conta", exact: true })
    .click();
  await expect(
    page.getByText(
      "Confira seu e-mail para confirmar o cadastro. Depois, entre com sua senha.",
    ),
  ).toBeVisible();
  await expect(password).toHaveValue("");
  expect(signupRequests).toBe(1);
  expect(
    await page.evaluate(() =>
      JSON.stringify({ ...localStorage, ...sessionStorage }),
    ),
  ).not.toContain("Abcdefgh1234");
});

test("limite do servidor é explicado sem revelar se a conta existe", async ({
  page,
}) => {
  await page.route(
    "https://uvmmmhpiheifvifmugmk.supabase.co/auth/v1/token**",
    (route) =>
      route.fulfill({
        status: 429,
        json: { code: "over_request_rate_limit", msg: "Too many requests" },
      }),
  );
  await page.goto("/");
  await page
    .getByLabel("E-mail", { exact: true })
    .fill("security@example.invalid");
  await page.getByLabel("Senha", { exact: true }).fill("Abcdefgh1234");
  await page
    .locator("form")
    .getByRole("button", { name: "Entrar", exact: true })
    .click();
  await expect(page.getByRole("alert")).toHaveText(
    "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
  );
});
