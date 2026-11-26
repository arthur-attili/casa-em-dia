// Uma falha de leitura não transforma uma gravação confirmada em falha de escrita.
export async function commitAndReload<T>(
  write: () => Promise<T>,
  apply: (value: T) => void,
  reload: () => Promise<void>,
  onStale: () => void,
): Promise<void> {
  const confirmed = await write();
  apply(confirmed);
  try {
    await reload();
  } catch {
    onStale();
  }
}
