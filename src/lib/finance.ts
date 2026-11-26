import {
  categories,
  type Entry,
  type EntryInput,
  type MonthSummary,
  type Summary,
} from "./types";
export const MAX_CENTS = 999999999;
export const money = (cents: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    cents / 100,
  );
export const moneyInput = (cents: number) =>
  (cents / 100).toFixed(2).replace(".", ",");
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export function parseMoney(value: string): number {
  const clean = value.trim();
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(clean))
    throw new Error("Use um valor como 150,00 ou 1.234,56.");
  const [whole, fraction = ""] = clean.replaceAll(".", "").split(",");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_CENTS)
    throw new Error(
      "Informe um valor maior que zero e de até R$ 9.999.999,99.",
    );
  return cents;
}
export function summarize(entries: Entry[], month: string): Summary {
  const selected = entries.filter((e) => e.date.slice(0, 7) === month);
  const total = (type: Entry["type"]) =>
    selected
      .filter((e) => e.type === type)
      .reduce((sum, e) => sum + e.amount_cents, 0);
  const income = total("income"),
    expenses = total("expense"),
    saved = total("saving");
  return {
    income,
    expenses,
    saved,
    available: income - expenses - saved,
    savingRate: income > 0 ? (saved / income) * 100 : 0,
  };
}
export function shiftMonth(month: string, delta: number): string {
  const [year, m] = month.split("-").map(Number);
  const date = new Date(year, m - 1 + delta, 1, 12);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}
export function monthLabel(month: string, short = false): string {
  const [year, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", {
    month: short ? "short" : "long",
    ...(short ? {} : { year: "numeric" }),
  }).format(new Date(year, m - 1, 1, 12));
}
export function monthSeries(entries: Entry[], month: string): MonthSummary[] {
  return Array.from({ length: 6 }, (_, i) => {
    const m = shiftMonth(month, i - 5);
    return {
      month: m,
      label: monthLabel(m, true).replace(".", ""),
      ...summarize(entries, m),
    };
  });
}
export function validateEntry(entry: EntryInput): void {
  if (!["expense", "income", "saving"].includes(entry.type))
    throw new Error("Tipo de lançamento inválido.");
  if (
    !Number.isSafeInteger(entry.amount_cents) ||
    entry.amount_cents <= 0 ||
    entry.amount_cents > MAX_CENTS
  )
    throw new Error("Valor inválido.");
  const date = new Date(`${entry.date}T12:00:00`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(entry.date) ||
    !Number.isFinite(date.getTime()) ||
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}` !==
      entry.date ||
    entry.date < "2000-01-01" ||
    entry.date > "2100-12-31"
  )
    throw new Error("Informe uma data válida entre 2000 e 2100.");
  if (entry.type === "expense" && !categories.includes(entry.category))
    throw new Error("Escolha uma categoria válida.");
  if (entry.description.length > 160)
    throw new Error("A descrição deve ter até 160 caracteres.");
}
