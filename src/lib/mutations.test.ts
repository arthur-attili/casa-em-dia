import { describe, expect, it } from "vitest";
import { commitAndReload } from "./mutations";

describe("confirmação de gravação", () => {
  it("mantém registro confirmado e encerra o salvamento se a leitura seguinte falhar", async () => {
    const visible: { id: string; amount: number }[] = [];
    let stale = false;
    await expect(
      commitAndReload(
        async () => ({ id: "confirmed-id", amount: 12345 }),
        (entry) => {
          visible.push(entry);
        },
        async () => {
          throw new Error("Network failed");
        },
        () => {
          stale = true;
        },
      ),
    ).resolves.toBeUndefined();
    expect(visible).toEqual([{ id: "confirmed-id", amount: 12345 }]);
    expect(stale).toBe(true);
  });
  it("não altera a tela nem comunica sucesso quando a gravação falha", async () => {
    const visible: string[] = [];
    let stale = false;
    await expect(
      commitAndReload(
        async (): Promise<string> => {
          throw new Error("Write denied");
        },
        (id) => {
          visible.push(id);
        },
        async () => {},
        () => {
          stale = true;
        },
      ),
    ).rejects.toThrow("Write denied");
    expect(visible).toEqual([]);
    expect(stale).toBe(false);
  });
});
