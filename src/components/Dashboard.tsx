import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Plus, Pencil, PiggyBank, Wallet, CircleHelp } from "lucide-react";
import type { Entry, EntryType, HouseData } from "../lib/types";
import { money, monthSeries, summarize } from "../lib/finance";

export function SummaryStrip({
  data,
  month,
}: {
  data: HouseData;
  month: string;
}) {
  const totals = summarize(data.entries, month);
  const items = [
    {
      key: "income",
      label: "Renda da casa",
      value: totals.income,
      detail: "Todas as entradas do mês",
    },
    {
      key: "expenses",
      label: "Gastos do mês",
      value: totals.expenses,
      detail: totals.income
        ? `${Math.round((totals.expenses / totals.income) * 100)}% da renda utilizada`
        : "Adicione a renda para comparar",
    },
    {
      key: "saved",
      label: "Dinheiro guardado",
      value: totals.saved,
      detail: totals.income
        ? `${totals.savingRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% da renda reservada`
        : "Reservas registradas no mês",
    },
    {
      key: "available",
      label: "Saldo disponível",
      value: totals.available,
      detail: "Após gastos e reservas",
    },
  ];
  return (
    <section className="summary-strip" aria-label="Resumo financeiro do mês">
      {items.map((item) => (
        <div className={`metric metric-${item.key}`} key={item.key}>
          <span className="metric-label">
            {item.label}
            {item.key === "available" && (
              <span title="Renda menos gastos e dinheiro guardado">
                <CircleHelp size={14} />
              </span>
            )}
          </span>
          <strong
            data-testid={`${item.key}-value`}
            className={item.value < 0 ? "negative" : ""}
          >
            {money(item.value)}
          </strong>
          <span className="metric-detail">{item.detail}</span>
        </div>
      ))}
    </section>
  );
}

export function GoalPanel({
  data,
  month,
  canEdit,
  onEdit,
  onSave,
}: {
  data: HouseData;
  month: string;
  canEdit: boolean;
  onEdit: () => void;
  onSave: () => void;
}) {
  const summary = summarize(data.entries, month);
  const goal =
    data.goals.find((g) => g.month === `${month}-01`)?.amount_cents ?? 0;
  const percent = goal ? Math.round((summary.saved / goal) * 100) : 0;
  return (
    <section className="panel goal-panel">
      <div className="panel-heading">
        <div className="heading-with-icon">
          <PiggyBank size={20} />
          <h2>Um pouco hoje. Mais tranquilidade amanhã.</h2>
        </div>
        {canEdit && (
          <button className="text-button" onClick={onEdit}>
            {goal ? "Editar meta" : "Definir meta"}
          </button>
        )}
      </div>
      <div className="goal-content">
        <div>
          <p className="muted">Meta de economia do mês</p>
          <p className="goal-number">
            {money(summary.saved)}{" "}
            <span>{goal ? `de ${money(goal)}` : "guardados"}</span>
          </p>
          <p className="small muted">
            {goal
              ? summary.saved >= goal
                ? "Meta alcançada. Cada reserva faz diferença."
                : `Faltam ${money(goal - summary.saved)} para chegar lá.`
              : "Defina um objetivo para acompanhar o progresso da casa."}
          </p>
        </div>
        <div className="goal-progress">
          <div className="progress-label">
            <span>{goal ? `${percent}% da meta` : "Ainda sem meta"}</span>
            <span>{goal ? money(goal) : "—"}</span>
          </div>
          <progress
            max={goal || 1}
            value={Math.min(summary.saved, goal || 0)}
            aria-label="Progresso da meta de economia"
          />
          <button className="text-button" onClick={onSave}>
            <Plus size={15} />
            Guardar dinheiro
          </button>
        </div>
      </div>
    </section>
  );
}

const tones = [
  "var(--chart-saved, #287052)",
  "var(--chart-tone-2, #56685e)",
  "var(--chart-tone-3, #82958a)",
  "var(--chart-tone-4, #b1beb6)",
  "var(--chart-tone-5, #cfd7d1)",
  "var(--chart-tone-6, #e4e8e5)",
];
export function Charts({ data, month }: { data: HouseData; month: string }) {
  const summary = summarize(data.entries, month);
  const byCategory = Object.entries(
    data.entries
      .filter((e) => e.type === "expense" && e.date.startsWith(month))
      .reduce<Record<string, number>>((acc, e) => {
        acc[e.category] = (acc[e.category] ?? 0) + e.amount_cents;
        return acc;
      }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const slices = byCategory
    .slice(0, 5)
    .map(([name, value]) => ({ name, value }));
  if (byCategory.length > 5)
    slices.push({
      name: "Demais categorias",
      value: byCategory.slice(5).reduce((sum, [, value]) => sum + value, 0),
    });
  return (
    <div className="charts-grid">
      <section className="panel evolution-panel">
        <div className="panel-heading">
          <div>
            <h2>O mês em perspectiva</h2>
            <p className="small muted">
              Renda, gastos e reservas nos últimos 6 meses
            </p>
          </div>
          <span className="tag neutral">6 MESES</span>
        </div>
        <div className="chart-legend">
          <span>
            <i className="legend-dot income-dot" />
            Renda
          </span>
          <span>
            <i className="legend-dot expense-dot" />
            Gastos
          </span>
          <span>
            <i className="legend-dot saving-dot" />
            Guardado
          </span>
        </div>
        <div
          className="bar-chart"
          role="img"
          aria-label="Gráfico dos últimos seis meses. Os totais do mês selecionado estão no resumo acima."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={monthSeries(data.entries, month)}
              barGap={4}
              margin={{ top: 15, left: -14, right: 0, bottom: 0 }}
            >
              <CartesianGrid
                vertical={false}
                stroke="var(--chart-grid, #e9ece9)"
                strokeDasharray="3 3"
              />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--chart-label, #6c756f)", fontSize: 13 }}
                dy={8}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--chart-label, #6c756f)", fontSize: 12 }}
                tickFormatter={(v) => `${v / 100000} mil`}
              />
              <Tooltip
                formatter={(v, name) => [money(Number(v)), name]}
                cursor={{ fill: "var(--chart-cursor, #f5f6f5)" }}
                contentStyle={{
                  borderRadius: 6,
                  border: "1px solid #dce2dd",
                  fontSize: 14,
                }}
              />
              <Bar
                isAnimationActive={false}
                name="Renda"
                dataKey="income"
                fill="var(--chart-income, #d7dfd9)"
                radius={[3, 3, 0, 0]}
                maxBarSize={22}
              />
              <Bar
                isAnimationActive={false}
                name="Gastos"
                dataKey="expenses"
                fill="var(--chart-expense, #45544b)"
                radius={[3, 3, 0, 0]}
                maxBarSize={22}
              />
              <Bar
                isAnimationActive={false}
                name="Guardado"
                dataKey="saved"
                fill="var(--chart-saved, #287052)"
                radius={[3, 3, 0, 0]}
                maxBarSize={22}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <details className="chart-data">
          <summary>Ver valores do gráfico</summary>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Mês</th>
                  <th>Renda</th>
                  <th>Gastos</th>
                  <th>Guardado</th>
                </tr>
              </thead>
              <tbody>
                {monthSeries(data.entries, month).map((row) => (
                  <tr key={row.month}>
                    <td>{row.month}</td>
                    <td>{money(row.income)}</td>
                    <td>{money(row.expenses)}</td>
                    <td>{money(row.saved)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
      <section className="panel category-panel">
        <div className="panel-heading">
          <div>
            <h2>Para onde foi?</h2>
            <p className="small muted">Gastos por categoria neste mês</p>
          </div>
        </div>
        {summary.expenses ? (
          <>
            <div className="donut-chart">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    isAnimationActive={false}
                    data={slices}
                    dataKey="value"
                    innerRadius={64}
                    outerRadius={84}
                    paddingAngle={3}
                    stroke="none"
                    startAngle={90}
                    endAngle={-270}
                  >
                    {slices.map((slice, i) => (
                      <Cell key={slice.name} fill={tones[i]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => money(Number(v))} />
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-label">
                <span>Total gasto</span>
                <strong>{money(summary.expenses)}</strong>
              </div>
            </div>
            <ul className="category-list">
              {slices.map((slice, i) => (
                <li key={slice.name}>
                  <span>
                    <svg width="9" height="9" aria-hidden="true">
                      <circle cx="4.5" cy="4.5" r="4.5" fill={tones[i]} />
                    </svg>
                    {slice.name}
                  </span>
                  <strong>{money(slice.value)}</strong>
                  <span className="muted">
                    {Math.round((slice.value / summary.expenses) * 100)}%
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className="empty-chart">
            <Wallet size={30} />
            <p>Seu primeiro gasto começa o gráfico.</p>
            <span className="small muted">
              As categorias aparecem conforme você registra.
            </span>
          </div>
        )}
      </section>
    </div>
  );
}

export function Transactions({
  data,
  month,
  userId,
  onEdit,
  onAdd,
  compact = false,
  filter = "all",
  search = "",
  onViewAll,
}: {
  data: HouseData;
  month: string;
  userId?: string;
  onEdit: (entry: Entry) => void;
  onAdd: (type: EntryType) => void;
  compact?: boolean;
  filter?: string;
  search?: string;
  onViewAll?: () => void;
}) {
  const selected = data.entries
    .filter(
      (e) =>
        e.date.startsWith(month) &&
        (filter === "all" || e.type === filter) &&
        `${e.description} ${e.category} ${data.members.find((m) => m.user_id === e.created_by)?.display_name}`
          .toLocaleLowerCase("pt-BR")
          .includes(search.toLocaleLowerCase("pt-BR")),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const rows = compact ? selected.slice(0, 5) : selected;
  return (
    <section className="panel transactions-panel">
      <div className="panel-heading">
        <div>
          <h2>{compact ? "Últimos lançamentos" : "Lançamentos do mês"}</h2>
          <p className="small muted">
            {selected.length} {selected.length === 1 ? "registro" : "registros"}{" "}
            · Todos os moradores
          </p>
        </div>
        {compact && (
          <button className="text-button" onClick={onViewAll}>
            Ver todos
          </button>
        )}
      </div>
      {rows.length ? (
        <div className="table-wrap">
          <table className="transactions-table">
            <thead>
              <tr>
                <th>Descrição</th>
                <th>Categoria</th>
                <th>Morador</th>
                <th>Data</th>
                <th className="align-right">Valor</th>
                <th>
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((entry) => {
                const member = data.members.find(
                  (m) => m.user_id === entry.created_by,
                );
                return (
                  <tr key={entry.id}>
                    <td>
                      <span className="entry-description">
                        {entry.description || entry.category}
                      </span>
                      <span className="mobile-entry-detail">
                        {entry.category} · {entry.date.slice(8, 10)}/
                        {entry.date.slice(5, 7)}
                      </span>
                    </td>
                    <td className="category-cell">
                      <span
                        className={`category-tag ${entry.type !== "expense" ? "positive-tag" : ""}`}
                      >
                        {entry.type === "income"
                          ? "Renda"
                          : entry.type === "saving"
                            ? "Reserva"
                            : entry.category}
                      </span>
                    </td>
                    <td className="member-cell">
                      <span className="inline-member">
                        <span className="avatar tiny">
                          {member?.display_name.slice(0, 1) ?? "?"}
                        </span>
                        {member?.display_name ?? "Morador"}
                      </span>
                    </td>
                    <td className="date-cell">
                      {entry.date.slice(8, 10)}/{entry.date.slice(5, 7)}
                    </td>
                    <td
                      className={`align-right amount-cell ${entry.type !== "expense" ? "positive" : ""}`}
                    >
                      {entry.type === "income"
                        ? "+ "
                        : entry.type === "expense"
                          ? "− "
                          : ""}
                      {money(entry.amount_cents)}
                      <span className="mobile-entry-detail">
                        {entry.type === "expense"
                          ? member?.display_name
                          : entry.type === "saving"
                            ? "Reserva"
                            : "Renda"}
                      </span>
                    </td>
                    <td className="action-cell">
                      {entry.created_by === userId && (
                        <button
                          className="icon-button"
                          aria-label="Editar"
                          onClick={() => onEdit(entry)}
                        >
                          <Pencil size={15} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">
          <Wallet size={28} />
          <h3>
            {search || filter !== "all"
              ? "Nenhum resultado para este filtro."
              : "Nenhum lançamento neste mês."}
          </h3>
          <p className="muted">
            {search || filter !== "all"
              ? "Tente outra busca ou categoria."
              : "Comece registrando a renda ou o primeiro gasto da casa."}
          </p>
          {!search && filter === "all" && (
            <button
              className="button secondary"
              onClick={() => onAdd("expense")}
            >
              <Plus size={16} />
              Registrar primeiro gasto
            </button>
          )}
        </div>
      )}
    </section>
  );
}
