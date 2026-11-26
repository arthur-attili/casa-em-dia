import type { HouseData, Entry } from "./types";
import { shiftMonth, today } from "./finance";
export const DEMO_USER = "demo-ana";
export const DEMO_KEY = "casa-em-dia:demo:v1";
export function createDemo(): HouseData {
  const month = today().slice(0, 7);
  const entries: Entry[] = [];
  const add = (
    m: string,
    type: Entry["type"],
    amount_cents: number,
    category: string,
    description: string,
    day = 5,
    author = DEMO_USER,
  ) =>
    entries.push({
      id: crypto.randomUUID(),
      household_id: "demo-house",
      created_by: author,
      date: `${m}-${String(day).padStart(2, "0")}`,
      type,
      amount_cents,
      category,
      description,
    });
  for (let i = -5; i < 0; i++) {
    const m = shiftMonth(month, i);
    add(m, "income", 780000, "Renda", "Renda da casa");
    add(m, "expense", 570000 + i * 14000, "Moradia", "Despesas do mês");
    add(m, "saving", 60000 + (i + 5) * 9000, "Economia", "Reserva do mês");
  }
  add(month, "income", 450000, "Renda", "Salário · Ana", 1);
  add(month, "income", 330000, "Renda", "Salário · Lucas", 1, "demo-lucas");
  add(month, "expense", 180000, "Moradia", "Aluguel", 5);
  add(month, "expense", 56890, "Mercado", "Compras da semana", 8, "demo-lucas");
  add(month, "expense", 28450, "Contas da casa", "Energia elétrica", 10);
  add(month, "expense", 11990, "Contas da casa", "Internet", 10);
  add(month, "expense", 18500, "Transporte", "Combustível", 12, "demo-lucas");
  add(month, "expense", 12800, "Alimentação", "Almoço de domingo", 15);
  add(month, "expense", 8500, "Lazer", "Cinema", 16, "demo-lucas");
  add(month, "expense", 7630, "Saúde", "Farmácia", 18);
  add(month, "expense", 24180, "Mercado", "Hortifruti e mercado", 20);
  add(month, "saving", 120000, "Economia", "Reserva de emergência", 6);
  return {
    household: { id: "demo-house", name: "Nossa casa", owner_id: DEMO_USER },
    members: [
      { household_id: "demo-house", user_id: DEMO_USER, display_name: "Ana" },
      {
        household_id: "demo-house",
        user_id: "demo-lucas",
        display_name: "Lucas",
      },
    ],
    entries,
    goals: [
      {
        household_id: "demo-house",
        month: `${month}-01`,
        amount_cents: 150000,
      },
    ],
  };
}
export function readDemo(): HouseData {
  const raw = localStorage.getItem(DEMO_KEY);
  if (!raw) return createDemo();
  try {
    const parsed = JSON.parse(raw);
    if (
      parsed.household?.id === "demo-house" &&
      Array.isArray(parsed.entries) &&
      Array.isArray(parsed.members) &&
      Array.isArray(parsed.goals)
    )
      return parsed;
  } catch {
    /* A corrupt demo can safely be replaced with example data. */
  }
  return createDemo();
}
