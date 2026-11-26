import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { Modal } from "./Modal";
import { categories, type Entry, type EntryType } from "../lib/types";
import { moneyInput, parseMoney, today } from "../lib/finance";
import type { HouseholdStore } from "../lib/useHousehold";

export function EntryDialog({
  store,
  type,
  entry,
  month,
  onClose,
}: {
  store: HouseholdStore;
  type: EntryType;
  entry?: Entry;
  month: string;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState(
    entry ? moneyInput(entry.amount_cents) : "",
  );
  const [date, setDate] = useState(
    entry?.date ?? (today().startsWith(month) ? today() : `${month}-01`),
  );
  const [category, setCategory] = useState(entry?.category ?? "Mercado");
  const [description, setDescription] = useState(entry?.description ?? "");
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const label =
    type === "expense" ? "gasto" : type === "income" ? "renda" : "reserva";
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await store.saveEntry(
        {
          type,
          amount_cents: parseMoney(amount),
          date,
          category:
            type === "expense"
              ? category
              : type === "income"
                ? "Renda"
                : "Economia",
          description: description.trim(),
        },
        entry?.id,
      );
      onClose();
    } catch (err) {
      setError((err as Error).message);
    }
  }
  return (
    <Modal
      title={`${entry ? "Editar" : "Adicionar"} ${label}`}
      onClose={() => {
        if (!store.busy) onClose();
      }}
    >
      <form onSubmit={submit} className="form-stack">
        <p className="muted">
          {type === "saving"
            ? "Registre o dinheiro que você realmente separou para guardar."
            : type === "income"
              ? "Inclua salários e outras entradas na renda da casa."
              : "Um registro rápido para manter as contas em dia."}
        </p>
        <label>
          Valor (R$)
          <input
            autoFocus
            inputMode="decimal"
            placeholder="0,00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            className="amount-input"
            maxLength={16}
          />
        </label>
        <div className="form-grid">
          {type === "expense" && (
            <label>
              Categoria
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Data
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              min="2000-01-01"
              max="2100-12-31"
              required
            />
          </label>
        </div>
        <label>
          Descrição (opcional)
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              type === "expense"
                ? "Ex.: compras da semana"
                : type === "income"
                  ? "Ex.: salário de novembro"
                  : "Ex.: reserva de emergência"
            }
            maxLength={160}
          />
        </label>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        {confirmDelete ? (
          <div className="delete-confirm">
            <p>Excluir este lançamento? Esta ação não pode ser desfeita.</p>
            <button
              type="button"
              className="button danger"
              disabled={store.busy}
              onClick={async () => {
                try {
                  await store.deleteEntry(entry!.id);
                  onClose();
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              Confirmar exclusão
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={() => setConfirmDelete(false)}
            >
              Manter lançamento
            </button>
          </div>
        ) : (
          <div className="modal-actions">
            {entry && (
              <button
                type="button"
                className="icon-button delete-button"
                aria-label="Excluir lançamento"
                disabled={store.busy}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={19} />
              </button>
            )}
            <button
              type="button"
              className="button secondary"
              disabled={store.busy}
              onClick={onClose}
            >
              Cancelar
            </button>
            <button className="button" disabled={store.busy}>
              {store.busy ? "Salvando…" : `Salvar ${label}`}
            </button>
          </div>
        )}
      </form>
    </Modal>
  );
}
