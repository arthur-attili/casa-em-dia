import { useState } from "react";
import { Copy, Users, KeyRound } from "lucide-react";
import type { HouseholdStore } from "../lib/useHousehold";

export function HouseholdPanel({ store }: { store: HouseholdStore }) {
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState("");
  const data = store.data!;
  const isOwner = data.household.owner_id === store.userId;
  return (
    <div className="house-grid">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Quem divide a casa</h2>
            <p className="small muted">
              Cada pessoa participa com a própria conta.
            </p>
          </div>
          <Users size={20} />
        </div>
        <div className="members-list">
          {data.members.map((member) => (
            <div key={member.user_id} className="member-row">
              <span className="avatar">{member.display_name.slice(0, 1)}</span>
              <div>
                <strong>
                  {member.display_name}
                  {member.user_id === store.userId ? " (você)" : ""}
                </strong>
                <span className="small muted">
                  {member.user_id === data.household.owner_id
                    ? "Responsável pela casa"
                    : "Morador"}
                </span>
              </div>
              <span className="tag neutral">
                {member.user_id === data.household.owner_id
                  ? "ADMIN"
                  : "MEMBRO"}
              </span>
            </div>
          ))}
        </div>
        <div className="panel-note">
          Todos podem ver os dados da casa. Cada morador edita seus próprios
          lançamentos; o responsável define as metas.
        </div>
      </section>
      <section className="panel invitation-panel">
        <div className="panel-heading">
          <div>
            <h2>Mais gente, a mesma organização.</h2>
            <p className="small muted">
              Convide outra pessoa para registrar com você.
            </p>
          </div>
          <KeyRound size={20} />
        </div>
        <div className="invitation-content">
          {store.demo ? (
            <div className="notice">
              Os convites serão habilitados quando o Supabase estiver conectado.
              Esta demonstração não sincroniza entre celulares.
            </div>
          ) : isOwner ? (
            <>
              <p className="muted">
                Gere um código e envie à pessoa que mora com você. Ela cria uma
                conta, escolhe “Tenho um convite” e cola o código.
              </p>
              <button
                className="button"
                disabled={store.busy}
                onClick={async () => {
                  try {
                    setCode(await store.invite());
                    setCopied(false);
                    setMessage("");
                  } catch (err) {
                    setMessage((err as Error).message);
                  }
                }}
              >
                {store.busy
                  ? "Gerando…"
                  : code
                    ? "Gerar outro código"
                    : "Gerar convite"}
              </button>
              {code && (
                <div className="invite-result">
                  <label>
                    Código do convite
                    <textarea
                      readOnly
                      value={code}
                      rows={3}
                      onFocus={(e) => e.target.select()}
                    />
                  </label>
                  <button
                    className="button secondary"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(code);
                        setCopied(true);
                      } catch {
                        setMessage(
                          "Selecione o código acima e copie manualmente.",
                        );
                      }
                    }}
                  >
                    <Copy size={16} />
                    {copied ? "Código copiado" : "Copiar código"}
                  </button>
                  <p className="small muted">
                    Válido por 48 horas e para uma pessoa. Gerar outro código
                    invalida o anterior.
                  </p>
                </div>
              )}
            </>
          ) : (
            <p className="muted">
              Peça ao responsável pela casa para gerar um convite.
            </p>
          )}
          {message && (
            <p className="field-error" role="alert">
              {message}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
