export type EntryType = "expense" | "income" | "saving";
export interface Entry {
  id: string;
  household_id: string;
  created_by: string;
  type: EntryType;
  amount_cents: number;
  date: string;
  category: string;
  description: string;
}
export type EntryInput = Omit<Entry, "id" | "household_id" | "created_by">;
export interface Household {
  id: string;
  name: string;
  owner_id: string;
}
export interface Member {
  household_id: string;
  user_id: string;
  display_name: string;
}
export interface Goal {
  household_id: string;
  month: string;
  amount_cents: number;
}
export interface Summary {
  income: number;
  expenses: number;
  saved: number;
  available: number;
  savingRate: number;
}
export interface MonthSummary extends Summary {
  month: string;
  label: string;
}
export interface HouseData {
  household: Household;
  members: Member[];
  entries: Entry[];
  goals: Goal[];
}
export const categories = [
  "Mercado",
  "Moradia",
  "Contas da casa",
  "Transporte",
  "Alimentação",
  "Saúde",
  "Lazer",
  "Educação",
  "Compras",
  "Outros",
];
