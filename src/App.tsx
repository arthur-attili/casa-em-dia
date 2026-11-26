import { useState, type FormEvent } from "react";
import {
  House,
  LayoutDashboard,
  List,
  PiggyBank,
  Users,
  Plus,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Search,
  X,
  SlidersHorizontal,
  Wallet,
  Check,
} from "lucide-react";
import { useHousehold, type HouseholdStore } from "./lib/useHousehold";
import {
  monthLabel,
  moneyInput,
  parseMoney,
  shiftMonth,
  today,
} from "./lib/finance";
import type { Entry, EntryType } from "./lib/types";
import { Auth, Onboarding } from "./components/Auth";
import {
  Charts,
  GoalPanel,
  SummaryStrip,
  Transactions,
} from "./components/Dashboard";
import { EntryDialog } from "./components/EntryDialog";
import { HouseholdPanel } from "./components/HouseholdPanel";
import { Modal } from "./components/Modal";

type Section = "overview" | "entries" | "savings" | "house";
const navigation = [
  { id: "overview" as const, label: "Visão geral", icon: LayoutDashboard },
  { id: "entries" as const, label: "Lançamentos", icon: List },
  { id: "savings" as const, label: "Economia", icon: PiggyBank },
  { id: "house" as const, label: "Nossa casa", icon: Users },
];
export default function App() {
  const store = useHousehold();
  return (
    <HouseholdApp
      key={store.demo ? "demo" : (store.userId ?? "signed-out")}
      store={store}
    />
  );
}

function HouseholdApp({ store }: { store: HouseholdStore }) {
  const [section, setSection] = useState<Section>("overview");
  const [month, setMonth] = useState(today().slice(0, 7));
  const [entryDialog, setEntryDialog] = useState<{
    type: EntryType;
    entry?: Entry;
  } | null>(null);
  const [goalOpen, setGoalOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [toast, setToast] = useState("");
  const [goalValue, setGoalValue] = useState("");
  const [goalError, setGoalError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const add = (type: EntryType) => {
    setToast("");
    setEntryDialog({ type });
  };
  const edit = (entry: Entry) => setEntryDialog({ type: entry.type, entry });
  if (store.loading && !store.data)
    return (
      <main className="loading-state" aria-live="polite">
        <span className="brand-mark">
          <House size={24} />
        </span>
        <p>Organizando as contas…</p>
      </main>
    );
  if (!store.demo && !store.user)
    return (
      <>
        <Auth store={store} />
        {store.error && (
          <div className="auth-error" role="alert">
            {store.error}
          </div>
        )}
      </>
    );
  if (!store.data)
    return (
      <>
        <Onboarding store={store} />
        {store.error && (
          <div className="auth-error" role="alert">
            {store.error}
          </div>
        )}
      </>
    );
  const data = store.data;
  const currentMember = data.members.find((m) => m.user_id === store.userId);
  const canEdit = data.household.owner_id === store.userId;
  const openGoal = () => {
    setGoalValue(
      data.goals.find((g) => g.month === `${month}-01`)
        ? moneyInput(
            data.goals.find((g) => g.month === `${month}-01`)!.amount_cents,
          )
        : "",
    );
    setGoalError("");
    setGoalOpen(true);
  };
  async function submitGoal(e: FormEvent) {
    e.preventDefault();
    setGoalError("");
    try {
      await store.saveGoal(month, parseMoney(goalValue));
      setGoalOpen(false);
    } catch (err) {
      setGoalError((err as Error).message);
    }
  }
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Ir para o conteúdo
      </a>
      <aside className="sidebar">
        <a href="/" className="brand">
          <span className="brand-mark">
            <House size={21} />
          </span>
          casa em dia<span className="brand-dot">.</span>
        </a>
        <div className="house-switcher">
          <span className="house-icon">
            <House size={18} />
          </span>
          <div>
            <strong>{data.household.name}</strong>
            <span>{data.members.length} moradores</span>
          </div>
          <span className="small muted">BRL</span>
        </div>
        <span className="sidebar-label">SEU ESPAÇO</span>
        <nav aria-label="Navegação principal">
          {navigation.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${section === item.id ? "active" : ""}`}
              aria-current={section === item.id ? "page" : undefined}
              onClick={() => {
                setSection(item.id);
                setToast("");
              }}
            >
              <item.icon size={19} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="small">UMA COISA DE CADA VEZ</span>
            <p>Registrar hoje é o primeiro passo para planejar amanhã.</p>
            <PiggyBank size={25} />
          </div>
          <div className="current-user">
            <span className="avatar">
              {currentMember?.display_name.slice(0, 1) ?? "?"}
            </span>
            <div>
              <strong>{currentMember?.display_name ?? "Minha conta"}</strong>
              <span>
                {store.demo
                  ? "Demonstração local"
                  : canEdit
                    ? "Responsável"
                    : "Morador"}
              </span>
            </div>
            <button
              className="icon-button"
              aria-label="Sair"
              title="Sair"
              onClick={() => {
                void store.leave().catch(() => {});
              }}
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <House size={15} />
            <span>{data.household.name}</span>
            <span className="breadcrumb-slash">/</span>
            <strong>{navigation.find((n) => n.id === section)?.label}</strong>
          </div>
          <div className="topbar-right">
            <span className={`sync-label ${store.demo ? "demo-label" : ""}`}>
              {store.demo ? (
                "Demonstração"
              ) : (
                <>
                  <span className="status-dot" />
                  {store.syncStatus}
                </>
              )}
            </span>
            <div
              className="avatar-stack"
              aria-label={`${data.members.length} moradores`}
            >
              {data.members.slice(0, 3).map((m) => (
                <span
                  className="avatar tiny"
                  title={m.display_name}
                  key={m.user_id}
                >
                  {m.display_name.slice(0, 1)}
                </span>
              ))}
            </div>
          </div>
        </header>
        <main id="main" className="main-content">
          {store.demo && (
            <div className="demo-banner">
              <span>
                <span className="demo-tag">DEMO</span>Dados de exemplo. Seus
                testes ficam apenas neste navegador.
              </span>
              <button
                onClick={() => {
                  void store.leave().catch(() => {});
                }}
              >
                Sair da demonstração
              </button>
            </div>
          )}
          {store.error && (
            <div className="error-banner" role="alert">
              <span>{store.error}</span>
              <button
                className="icon-button"
                onClick={store.clearError}
                aria-label="Fechar aviso"
              >
                <X size={17} />
              </button>
            </div>
          )}
          {toast && (
            <div className="notice toast" role="status">
              <Check size={17} />
              {toast}
              <button
                className="icon-button"
                onClick={() => setToast("")}
                aria-label="Fechar confirmação"
              >
                <X size={17} />
              </button>
            </div>
          )}
          <div className="page-heading">
            <div>
              <span className="eyebrow">
                {section === "house"
                  ? "JUNTOS NAS CONTAS"
                  : "CADA REGISTRO CONTA"}
              </span>
              <h1>{navigation.find((n) => n.id === section)?.label}</h1>
              <p className="muted">
                {section === "overview"
                  ? "Mais clareza para cuidar do que é de vocês."
                  : section === "entries"
                    ? "O dia a dia da casa, registro por registro."
                    : section === "savings"
                      ? "Pequenas escolhas de hoje, planos de amanhã."
                      : "Todo mundo participa. A organização é compartilhada."}
              </p>
            </div>
            {section !== "house" && (
              <button
                className="button main-add"
                onClick={() =>
                  add(section === "savings" ? "saving" : "expense")
                }
              >
                <Plus size={18} />
                {section === "savings"
                  ? "Registrar reserva"
                  : "Adicionar gasto"}
              </button>
            )}
          </div>
          {section !== "house" && (
            <div className="month-toolbar">
              <div className="month-selector">
                <button
                  className="icon-button"
                  aria-label="Mês anterior"
                  disabled={month <= "2000-01"}
                  onClick={() => setMonth(shiftMonth(month, -1))}
                >
                  <ChevronLeft size={17} />
                </button>
                <label className="month-label">
                  <span className="sr-only">Selecionar mês</span>
                  <span>{monthLabel(month)}</span>
                  <input
                    type="month"
                    aria-label="Selecionar mês"
                    value={month}
                    min="2000-01"
                    max="2100-12"
                    onChange={(e) => {
                      if (
                        /^(20\d\d|2100)-(0[1-9]|1[0-2])$/.test(e.target.value)
                      )
                        setMonth(e.target.value);
                    }}
                  />
                </label>
                <button
                  className="icon-button"
                  aria-label="Próximo mês"
                  disabled={month >= "2100-12"}
                  onClick={() => setMonth(shiftMonth(month, 1))}
                >
                  <ChevronRight size={17} />
                </button>
              </div>
              <div className="toolbar-actions">
                <button className="text-button" onClick={() => add("income")}>
                  <Plus size={15} />
                  Adicionar renda
                </button>
                {section !== "savings" && (
                  <button
                    className="text-button mobile-hide"
                    onClick={() => {
                      void (async () => {
                        setRefreshing(true);
                        try {
                          await store.reload();
                        } catch {
                          /* Hook surfaces mutation errors; refresh has its own status. */ setToast(
                            "Não foi possível atualizar. Confira sua conexão.",
                          );
                        } finally {
                          setRefreshing(false);
                        }
                      })();
                    }}
                    disabled={store.demo || refreshing}
                  >
                    {refreshing ? "Atualizando…" : "Atualizar dados"}
                  </button>
                )}
              </div>
            </div>
          )}
          {section === "house" ? (
            <HouseholdPanel store={store} />
          ) : (
            <>
              <SummaryStrip data={data} month={month} />
              {section === "overview" && (
                <>
                  <Charts data={data} month={month} />
                  <GoalPanel
                    data={data}
                    month={month}
                    canEdit={canEdit}
                    onEdit={openGoal}
                    onSave={() => add("saving")}
                  />
                  <Transactions
                    data={data}
                    month={month}
                    userId={store.userId}
                    onEdit={edit}
                    onAdd={add}
                    compact
                    onViewAll={() => setSection("entries")}
                  />
                </>
              )}
              {section === "entries" && (
                <>
                  <div className="filters">
                    <label className="search-field">
                      <Search size={17} />
                      <input
                        aria-label="Buscar lançamentos"
                        placeholder="Buscar descrição, categoria ou morador"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </label>
                    <label className="filter-field">
                      <SlidersHorizontal size={16} />
                      <span className="sr-only">Tipo de lançamento</span>
                      <select
                        aria-label="Tipo de lançamento"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                      >
                        <option value="all">Todos os tipos</option>
                        <option value="expense">Gastos</option>
                        <option value="income">Rendas</option>
                        <option value="saving">Reservas</option>
                      </select>
                    </label>
                  </div>
                  <Transactions
                    data={data}
                    month={month}
                    userId={store.userId}
                    onEdit={edit}
                    onAdd={add}
                    filter={filter}
                    search={search}
                  />
                </>
              )}
              {section === "savings" && (
                <>
                  <GoalPanel
                    data={data}
                    month={month}
                    canEdit={canEdit}
                    onEdit={openGoal}
                    onSave={() => add("saving")}
                  />
                  <div className="savings-explanation">
                    <Wallet size={20} />
                    <p>
                      <strong>
                        Saldo disponível e economia são diferentes.
                      </strong>{" "}
                      O dinheiro guardado é o que vocês registraram como
                      reserva. O saldo disponível é o que resta da renda após os
                      gastos e essas reservas.
                    </p>
                  </div>
                  <Transactions
                    data={data}
                    month={month}
                    userId={store.userId}
                    onEdit={edit}
                    onAdd={add}
                    filter="saving"
                  />
                </>
              )}
            </>
          )}
          <footer className="app-footer">
            <span>
              casa em dia<span className="brand-dot">.</span>
            </span>
            <p>
              {store.demo
                ? "Uma prévia para fazer planos em conjunto."
                : "As contas são da casa. Os planos também."}
            </p>
            <span>Valores em reais (BRL)</span>
          </footer>
        </main>
        <nav className="mobile-nav" aria-label="Navegação no celular">
          {navigation.map((item) => (
            <button
              key={item.id}
              className={section === item.id ? "active" : ""}
              aria-current={section === item.id ? "page" : undefined}
              onClick={() => setSection(item.id)}
            >
              <item.icon size={19} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </div>
      {entryDialog && (
        <EntryDialog
          key={entryDialog.entry?.id ?? entryDialog.type}
          store={store}
          month={month}
          {...entryDialog}
          onClose={() => setEntryDialog(null)}
        />
      )}
      {goalOpen && (
        <Modal
          title="Meta de economia"
          onClose={() => {
            if (!store.busy) setGoalOpen(false);
          }}
        >
          <form className="form-stack" onSubmit={submitGoal}>
            <p className="muted">
              Quanto a casa quer guardar em {monthLabel(month)}? A meta é um
              objetivo e não altera o saldo.
            </p>
            <label>
              Meta (R$)
              <input
                autoFocus
                inputMode="decimal"
                required
                placeholder="0,00"
                value={goalValue}
                onChange={(e) => setGoalValue(e.target.value)}
                maxLength={16}
              />
            </label>
            {goalError && (
              <p className="field-error" role="alert">
                {goalError}
              </p>
            )}
            <div className="modal-actions">
              <button
                className="button secondary"
                type="button"
                disabled={store.busy}
                onClick={() => setGoalOpen(false)}
              >
                Cancelar
              </button>
              <button className="button" disabled={store.busy}>
                {store.busy ? "Salvando…" : "Salvar meta"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
