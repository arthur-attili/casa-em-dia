export class SessionScope {
  private identity: string | null = null;
  private generation = 0;
  transition(userId: string | null): boolean {
    if (this.identity === userId) return false;
    this.identity = userId;
    this.generation++;
    return true;
  }
  capture(): number {
    return this.generation;
  }
  matches(generation: number, userId: string | null): boolean {
    return this.generation === generation && this.identity === userId;
  }
}
