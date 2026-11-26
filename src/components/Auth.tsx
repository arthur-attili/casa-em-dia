import { useState, type FormEvent } from "react";
import { House, Check, ChartNoAxesCombined, Users, Wallet } from "lucide-react";
import { supabase } from "../lib/supabase";
import type { HouseholdStore } from "../lib/useHousehold";

export function Auth({ store }: { store: HouseholdStore }) {
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase || pending) return;
    setPending(true);
    setError("");
    setMessage("");
    try {
      const result = signup
        ? await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: { emailRedirectTo: window.location.origin },
          })
        : await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
      if (result.error) throw result.error;
      if (signup && !result.data.session)
        setMessage(
          "Confira seu e-mail para confirmar o cadastro. Depois, entre com sua senha.",
        );
    } catch (caught) {
      const rateLimited =
        typeof caught === "object" &&
        caught !== null &&
        "status" in caught &&
        caught.status === 429;
      setError(
        rateLimited
          ? "Muitas tentativas. Aguarde alguns minutos e tente novamente."
          : signup
            ? "Não foi possível criar a conta. Confira os dados e tente novamente. Se já tem cadastro, use Entrar."
            : "Não foi possível entrar. Confira e-mail, senha e a confirmação do cadastro.",
      );
    } finally {
      setPassword("");
      setPending(false);
    }
  }
  return (
    <div className="auth-layout">
      <section className="auth-story">
        <a className="brand" href="/" aria-label="Casa em dia, início">
          <span className="brand-mark">
            <House size={23} />
          </span>
          casa em dia<span className="brand-dot">.</span>
        </a>
        <div className="auth-copy">
          <span className="eyebrow">FINANÇAS COMPARTILHADAS</span>
          <h1>
            Uma casa.
            <br />
            Contas em dia.
          </h1>
          <p>
            Saiba para onde o dinheiro vai.
            <br />
            Decidam juntos o que vem depois.
          </p>
          <div className="story-list">
            <span>
              <Wallet size={19} />
              Gastos e renda no mesmo lugar
            </span>
            <span>
              <ChartNoAxesCombined size={19} />
              Mais clareza, mês após mês
            </span>
            <span>
              <Users size={19} />
              Cada morador participa pelo celular
            </span>
          </div>
        </div>
        <p className="auth-footnote">
          Menos contas de cabeça. Mais planos em conjunto.
        </p>
      </section>
      <main className="auth-main">
        <div className="auth-form">
          <span className="eyebrow">BOM TER VOCÊ POR AQUI</span>
          <h2>{signup ? "Comece pela sua conta." : "Entre na sua casa."}</h2>
          <p className="muted">
            {signup
              ? "Depois do cadastro, crie uma casa ou use um convite."
              : "As finanças da casa ficam melhores quando todos participam."}
          </p>
          {store.configured ? (
            <>
              <div className="segmented">
                <button
                  className={!signup ? "selected" : ""}
                  onClick={() => {
                    setSignup(false);
                    setPassword("");
                    setError("");
                    setMessage("");
                  }}
                >
                  Entrar
                </button>
                <button
                  className={signup ? "selected" : ""}
                  onClick={() => {
                    setSignup(true);
                    setPassword("");
                    setError("");
                    setMessage("");
                  }}
                >
                  Criar conta
                </button>
              </div>
              <form className="form-stack" onSubmit={submit}>
                <label>
                  E-mail
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@exemplo.com"
                    required
                  />
                </label>
                <label>
                  Senha
                  <input
                    type="password"
                    autoComplete={signup ? "new-password" : "current-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={signup ? 12 : 1}
                    placeholder={
                      signup ? "Pelo menos 12 caracteres" : "Sua senha"
                    }
                    required
                  />
                </label>
                {error && (
                  <p className="field-error" role="alert">
                    {error}
                  </p>
                )}
                {message && (
                  <p className="notice" role="status">
                    <Check size={18} />
                    {message}
                  </p>
                )}
                <button className="button full" disabled={pending}>
                  {pending
                    ? "Aguarde…"
                    : signup
                      ? "Criar minha conta"
                      : "Entrar"}
                </button>
              </form>
              <div className="divider">
                <span>ou conheça primeiro</span>
              </div>
            </>
          ) : (
            <div className="setup-note">
              <span className="tag">PRÉVIA LOCAL</span>
              <h3>Experimente antes de conectar.</h3>
              <p>
                Explore com dados de exemplo e teste seus registros. Nesta
                demonstração, os dados ficam apenas neste navegador.
              </p>
              <p>
                O acesso compartilhado será habilitado ao conectar o projeto
                Supabase.
              </p>
            </div>
          )}
          <button className="button secondary full" onClick={store.enterDemo}>
            Explorar demonstração
          </button>
          <p className="auth-fineprint">
            Demonstração com valores fictícios.
            <br />
            Nenhuma informação bancária é solicitada.
          </p>
        </div>
      </main>
    </div>
  );
}

export function Onboarding({ store }: { store: HouseholdStore }) {
  const [join, setJoin] = useState(false);
  const [name, setName] = useState("");
  const [home, setHome] = useState("Nossa casa");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      if (join) await store.joinHouse(code, name);
      else await store.createHouse(home, name);
    } catch (err) {
      setError((err as Error).message);
    }
  }
  return (
    <main className="onboarding">
      <a href="/" className="brand">
        <span className="brand-mark">
          <House size={23} />
        </span>
        casa em dia.
      </a>
      <div className="onboarding-box">
        <span className="eyebrow">TUDO COMEÇA POR AQUI</span>
        <h1>Vamos organizar a casa.</h1>
        <p className="muted">
          Você pode criar uma casa ou entrar com o código de um morador.
        </p>
        <div className="segmented">
          <button
            className={!join ? "selected" : ""}
            onClick={() => setJoin(false)}
          >
            Criar casa
          </button>
          <button
            className={join ? "selected" : ""}
            onClick={() => setJoin(true)}
          >
            Tenho um convite
          </button>
        </div>
        <form className="form-stack" onSubmit={submit}>
          <label>
            Como você quer ser chamado?
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              minLength={1}
              placeholder="Seu nome"
            />
          </label>
          {join ? (
            <label>
              Código do convite
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                minLength={64}
                maxLength={64}
                placeholder="Cole o código recebido"
                autoCapitalize="none"
                spellCheck={false}
              />
            </label>
          ) : (
            <label>
              Nome da casa
              <input
                required
                value={home}
                onChange={(e) => setHome(e.target.value)}
                minLength={2}
                maxLength={60}
              />
            </label>
          )}
          {error && (
            <p role="alert" className="field-error">
              {error}
            </p>
          )}
          <button className="button full" disabled={store.busy}>
            {store.busy
              ? "Aguarde…"
              : join
                ? "Entrar na casa"
                : "Criar minha casa"}
          </button>
        </form>
        <p className="auth-fineprint">
          Os participantes da casa podem ver rendas, gastos e reservas.
        </p>
        <button
          className="text-button"
          onClick={() => {
            void store.leave().catch(() => {});
          }}
        >
          Sair da conta
        </button>
      </div>
    </main>
  );
}
