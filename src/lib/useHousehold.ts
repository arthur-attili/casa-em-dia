import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { DEMO_KEY, DEMO_USER, readDemo } from "./demo";
import { validateEntry, MAX_CENTS } from "./finance";
import { commitAndReload } from "./mutations";
import type { Entry, EntryInput, HouseData } from "./types";
import { SessionScope } from "./sessionScope";

export function useHousehold() {
  const [demo, setDemo] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<HouseData | null>(null);
  const [loading, setLoading] = useState(!!supabase);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [syncStatus, setSyncStatus] = useState("Conectando");
  const revision = useRef(0);
  const sessionScope = useRef(new SessionScope());
  const demoRef = useRef<HouseData | null>(null);
  const userId = demo ? DEMO_USER : user?.id;

  const reload = useCallback(async () => {
    if (!supabase || !user || demo) return;
    const epoch = sessionScope.current.capture();
    if (!sessionScope.current.matches(epoch, user.id)) return;
    const request = ++revision.current;
    const { data: member, error: membershipError } = await supabase
      .from("household_members")
      .select("household_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (membershipError) throw membershipError;
    if (
      request !== revision.current ||
      !sessionScope.current.matches(epoch, user.id)
    )
      return;
    if (!member) {
      setData(null);
      return;
    }
    const home = member.household_id;
    const results = await Promise.all([
      supabase
        .from("households")
        .select("id,name,owner_id")
        .eq("id", home)
        .single(),
      supabase
        .from("household_members")
        .select("household_id,user_id,display_name")
        .eq("household_id", home),
      // Paginação explícita para não perder registros após o limite de 1.000 linhas do PostgREST.
      (async () => {
        const entries = [];
        for (let offset = 0; ; offset += 1000) {
          const page = await supabase!
            .from("entries")
            .select(
              "id,household_id,created_by,type,amount_cents,date,category,description",
            )
            .eq("household_id", home)
            .order("id")
            .range(offset, offset + 999);
          if (page.error) return { data: null, error: page.error };
          entries.push(...page.data);
          if (page.data.length < 1000) return { data: entries, error: null };
        }
      })(),
      supabase
        .from("monthly_goals")
        .select("household_id,month,amount_cents")
        .eq("household_id", home),
    ]);
    for (const result of results) if (result.error) throw result.error;
    if (
      request === revision.current &&
      sessionScope.current.matches(epoch, user.id)
    )
      setData({
        household: results[0].data!,
        members: results[1].data!,
        entries: results[2].data as HouseData["entries"],
        goals: results[3].data!,
      });
  }, [user, demo]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    let receivedAuthEvent = false;
    const applySession = (next: User | null) => {
      const changed = sessionScope.current.transition(next?.id ?? null);
      if (changed || !next) {
        revision.current++;
        setData(null);
        setBusy(false);
        setError("");
        demoRef.current = null;
        setDemo(false);
      }
      setUser(next);
      setLoading(changed && !!next);
    };
    supabase.auth
      .getSession()
      .then(({ data: sessionData, error: sessionError }) => {
        if (!active || receivedAuthEvent) return;
        if (sessionError)
          setError(
            "Não foi possível recuperar sua sessão. Tente entrar novamente.",
          );
        applySession(sessionData.session?.user ?? null);
      });
    const { data: auth } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!active) return;
        receivedAuthEvent = true;
        applySession(session?.user ?? null);
      },
    );
    return () => {
      active = false;
      auth.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user || demo) return;
    const epoch = sessionScope.current.capture();
    const current = () => sessionScope.current.matches(epoch, user.id);
    setLoading(true);
    reload()
      .catch((e) => {
        if (current()) setError(friendlyError(e));
      })
      .finally(() => {
        if (current()) setLoading(false);
      });
    return () => {
      revision.current++;
    };
  }, [user, demo, reload]);

  useEffect(() => {
    if (!supabase || demo || !data?.household.id) return;
    let active = true;
    const refresh = () => {
      reload().catch((e) => {
        if (active) setError(friendlyError(e));
      });
    };
    const home = data.household.id;
    const channel = supabase
      .channel(`household:${home}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "entries",
          filter: `household_id=eq.${home}`,
        },
        refresh,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "monthly_goals",
          filter: `household_id=eq.${home}`,
        },
        refresh,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "household_members",
          filter: `household_id=eq.${home}`,
        },
        refresh,
      )
      .subscribe((status) => {
        if (active)
          setSyncStatus(
            status === "SUBSCRIBED" ? "Sincronizado" : "Reconectando",
          );
      });
    const onFocus = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const interval = window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", onFocus);
    window.addEventListener("online", refresh);
    return () => {
      active = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener("online", refresh);
      void supabase!.removeChannel(channel);
    };
  }, [data?.household.id, demo, reload]);

  async function act<T>(operation: (epoch: number) => Promise<T>): Promise<T> {
    const epoch = sessionScope.current.capture();
    const actor = user?.id ?? null;
    setBusy(true);
    setError("");
    try {
      return await operation(epoch);
    } catch (e) {
      const message = friendlyError(e);
      if (sessionScope.current.matches(epoch, actor)) setError(message);
      throw new Error(message);
    } finally {
      if (sessionScope.current.matches(epoch, actor)) setBusy(false);
    }
  }
  function persist(next: HouseData) {
    // Persistir antes de atualizar a tela: quota/armazenamento bloqueado não vira falso sucesso.
    localStorage.setItem(DEMO_KEY, JSON.stringify(next));
    demoRef.current = next;
    setData(next);
  }
  function enterDemo() {
    setError("");
    try {
      const example = readDemo();
      demoRef.current = example;
      setData(example);
      setDemo(true);
      setLoading(false);
    } catch {
      setError("O navegador bloqueou o armazenamento da demonstração.");
    }
  }
  async function leave() {
    await act(async () => {
      if (!demo && supabase) {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      }
      revision.current++;
      setDemo(false);
      setData(null);
      demoRef.current = null;
    });
  }
  async function saveEntry(input: EntryInput, id?: string) {
    return act(async (epoch) => {
      validateEntry(input);
      if (!data || !userId)
        throw new Error("Entre na sua casa para registrar.");
      if (demo) {
        const current = demoRef.current!;
        const old = current.entries.find((e) => e.id === id);
        if (id && (!old || old.created_by !== userId))
          throw new Error("Você pode alterar apenas seus lançamentos.");
        const entry = {
          ...input,
          id: id ?? crypto.randomUUID(),
          household_id: current.household.id,
          created_by: userId,
        };
        persist({
          ...current,
          entries: id
            ? current.entries.map((e) => (e.id === id ? entry : e))
            : [...current.entries, entry],
        });
      } else {
        const query = id
          ? supabase!
              .from("entries")
              .update(input)
              .eq("id", id)
              .eq("created_by", userId)
          : supabase!.from("entries").insert({
              ...input,
              household_id: data.household.id,
              created_by: userId,
            });
        await commitAndReload(
          async () => {
            const { error, data: saved } = await query
              .select(
                "id,household_id,created_by,type,amount_cents,date,category,description",
              )
              .single();
            if (error) throw error;
            if (!saved)
              throw new Error("Não foi possível salvar o lançamento.");
            return saved as Entry;
          },
          (saved) => {
            if (!sessionScope.current.matches(epoch, userId)) return;
            revision.current++;
            setData((current) =>
              current && current.household.id === saved.household_id
                ? {
                    ...current,
                    entries: [
                      ...current.entries.filter((e) => e.id !== saved.id),
                      saved,
                    ],
                  }
                : current,
            );
          },
          async () => {
            if (sessionScope.current.matches(epoch, userId)) await reload();
          },
          () =>
            sessionScope.current.matches(epoch, userId) &&
            setError(
              "Lançamento salvo. Não foi possível atualizar os demais dados; tente atualizar o painel.",
            ),
        );
      }
    });
  }
  async function deleteEntry(id: string) {
    return act(async (epoch) => {
      if (demo) {
        const current = demoRef.current!;
        if (current.entries.find((e) => e.id === id)?.created_by !== userId)
          throw new Error("Você pode excluir apenas seus lançamentos.");
        persist({
          ...current,
          entries: current.entries.filter((e) => e.id !== id),
        });
      } else {
        await commitAndReload(
          async () => {
            const { error, data: deleted } = await supabase!
              .from("entries")
              .delete()
              .eq("id", id)
              .eq("created_by", userId)
              .select("id")
              .single();
            if (error) throw error;
            if (!deleted)
              throw new Error("Não foi possível excluir o lançamento.");
            return deleted.id as string;
          },
          (deletedId) => {
            if (!sessionScope.current.matches(epoch, userId ?? null)) return;
            revision.current++;
            setData((current) =>
              current && current.household.id === data?.household.id
                ? {
                    ...current,
                    entries: current.entries.filter((e) => e.id !== deletedId),
                  }
                : current,
            );
          },
          async () => {
            if (sessionScope.current.matches(epoch, userId ?? null))
              await reload();
          },
          () =>
            sessionScope.current.matches(epoch, userId ?? null) &&
            setError(
              "Lançamento excluído. Não foi possível atualizar os demais dados; tente atualizar o painel.",
            ),
        );
      }
    });
  }
  async function saveGoal(month: string, cents: number) {
    return act(async (epoch) => {
      if (!data || data.household.owner_id !== userId)
        throw new Error("Somente o responsável pode definir a meta.");
      if (!Number.isInteger(cents) || cents <= 0 || cents > MAX_CENTS)
        throw new Error("Meta inválida.");
      const goal = {
        household_id: data.household.id,
        month: `${month}-01`,
        amount_cents: cents,
      };
      if (demo) {
        const current = demoRef.current!;
        persist({
          ...current,
          goals: [...current.goals.filter((g) => g.month !== goal.month), goal],
        });
      } else {
        await commitAndReload(
          async () => {
            const { error, data: saved } = await supabase!
              .from("monthly_goals")
              .upsert(goal)
              .select("household_id,month,amount_cents")
              .single();
            if (error) throw error;
            return saved!;
          },
          (saved) => {
            if (!sessionScope.current.matches(epoch, userId)) return;
            revision.current++;
            setData((current) =>
              current && current.household.id === saved.household_id
                ? {
                    ...current,
                    goals: [
                      ...current.goals.filter((g) => g.month !== saved.month),
                      saved,
                    ],
                  }
                : current,
            );
          },
          async () => {
            if (sessionScope.current.matches(epoch, userId)) await reload();
          },
          () =>
            sessionScope.current.matches(epoch, userId) &&
            setError(
              "Meta salva. Não foi possível atualizar os demais dados; tente atualizar o painel.",
            ),
        );
      }
    });
  }
  async function createHouse(name: string, member: string) {
    return act(async () => {
      const { error } = await supabase!.rpc("create_household", {
        house_name: name.trim(),
        member_name: member.trim(),
      });
      if (error) throw error;
      await reload();
    });
  }
  async function joinHouse(code: string, member: string) {
    return act(async () => {
      const { error } = await supabase!.rpc("join_household", {
        invite_code: code.trim().toLowerCase(),
        member_name: member.trim(),
      });
      if (error) throw error;
      await reload();
    });
  }
  async function invite(): Promise<string> {
    return act(async () => {
      if (demo)
        throw new Error(
          "Convites ficam disponíveis depois de conectar o Supabase.",
        );
      const { data: code, error } = await supabase!.rpc("create_invitation", {
        home: data!.household.id,
      });
      if (error) throw error;
      return code as string;
    });
  }
  return {
    data,
    user,
    userId,
    demo,
    configured: !!supabase,
    loading,
    busy,
    error,
    clearError: () => setError(""),
    syncStatus,
    enterDemo,
    leave,
    saveEntry,
    deleteEntry,
    saveGoal,
    createHouse,
    joinHouse,
    invite,
    reload,
  };
}
export type HouseholdStore = ReturnType<typeof useHousehold>;
function friendlyError(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error && "message" in error
        ? String(error.message)
        : "";
  if (/fetch|network|Failed to fetch/i.test(message))
    return "Sem conexão com o servidor. Confira a internet e tente novamente.";
  if (/row.level|permission|denied/i.test(message))
    return "Você não tem permissão para esta alteração.";
  if (/relation .* does not exist|schema cache/i.test(message))
    return "O banco ainda não foi preparado. Execute o arquivo supabase/schema.sql no projeto.";
  return message || "Não foi possível concluir. Tente novamente.";
}
