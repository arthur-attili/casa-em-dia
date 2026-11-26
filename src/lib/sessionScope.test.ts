import { describe, expect, it } from "vitest";
import { SessionScope } from "./sessionScope";

describe("isolamento de respostas por sessão", () => {
  it("invalida leituras e gravações de A ao entrar B, mesmo quando A retorna depois", async () => {
    const scope = new SessionScope();
    scope.transition("A");
    const request = scope.capture();
    let resolve!: (value: string) => void;
    let visible = "dados B";
    const pending = new Promise<string>((done) => {
      resolve = done;
    }).then((value) => {
      if (scope.matches(request, "A")) visible = value;
    });
    scope.transition("B");
    resolve("dados privados A");
    await pending;
    expect(visible).toBe("dados B");
  });
  it("invalida a primeira sessão mesmo se a mesma pessoa voltar depois do logout", () => {
    const scope = new SessionScope();
    scope.transition("A");
    const old = scope.capture();
    scope.transition(null);
    scope.transition("A");
    expect(scope.matches(old, "A")).toBe(false);
    expect(scope.matches(scope.capture(), "A")).toBe(true);
  });
  it("preserva leituras na renovação de token da mesma identidade", () => {
    const scope = new SessionScope();
    expect(scope.transition("A")).toBe(true);
    const current = scope.capture();
    expect(scope.transition("A")).toBe(false);
    expect(scope.matches(current, "A")).toBe(true);
    expect(scope.matches(current, "B")).toBe(false);
  });
});
