import { describe, expect, it } from "vitest";
import { parseMoney, summarize, monthSeries, validateEntry } from "./finance";
import type { Entry } from "./types";
const entry = (
  type: Entry["type"],
  amount_cents: number,
  date = "2026-11-02",
): Entry => ({
  id: crypto.randomUUID(),
  household_id: "home",
  created_by: "me",
  type,
  amount_cents,
  date,
  category: "Mercado",
  description: "",
});
describe("dinheiro em reais", () => {
  it("preserva centavos e aceita formato brasileiro", () => {
    expect(parseMoney("1.234,56")).toBe(123456);
    expect(parseMoney("0,10")).toBe(10);
    expect(parseMoney("150")).toBe(15000);
  });
  it.each(["", "-10", "0", "1,999", "abc", "12.34", "1e3", "1.23,45"])(
    "rejeita valor inválido %s",
    (value) => {
      expect(() => parseMoney(value)).toThrow();
    },
  );
});
describe("resumo mensal", () => {
  it("separa reserva, despesa e saldo livre sem misturar outros meses", () => {
    expect(
      summarize(
        [
          entry("income", 500000),
          entry("expense", 210050),
          entry("saving", 100000),
          entry("expense", 99999, "2026-10-31"),
        ],
        "2026-11",
      ),
    ).toMatchObject({
      income: 500000,
      expenses: 210050,
      saved: 100000,
      available: 189950,
      savingRate: 20,
    });
  });
  it("mantém déficit e não divide por zero", () => {
    expect(summarize([entry("expense", 10000)], "2026-11")).toMatchObject({
      available: -10000,
      savingRate: 0,
    });
  });
  it("cruza anos e inclui meses vazios", () => {
    const series = monthSeries(
      [entry("income", 12300, "2025-12-01")],
      "2026-02",
    );
    expect(series).toHaveLength(6);
    expect(series.map((row) => row.month)).toEqual([
      "2025-09",
      "2025-10",
      "2025-11",
      "2025-12",
      "2026-01",
      "2026-02",
    ]);
    expect(series[3].income).toBe(12300);
    expect(series[5].expenses).toBe(0);
  });
  it("rejeita datas inexistentes e quantias inseguras", () => {
    expect(() =>
      validateEntry({ ...entry("expense", 100), date: "2026-02-30" }),
    ).toThrow();
    expect(() => validateEntry(entry("expense", 0))).toThrow();
    expect(() =>
      validateEntry(entry("expense", Number.MAX_SAFE_INTEGER)),
    ).toThrow();
  });
});
