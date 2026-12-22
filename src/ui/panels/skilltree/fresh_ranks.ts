/**
 * Ranks learned since the panel was opened. Taking one of them back corrects a slip and is free; every other rank
 * costs gold (meta refundCost). The panel owns one instance, so closing it settles the choices.
 */
export class FreshRanks {
  private readonly counts = new Map<string, number>();

  private static key(treeId: string, nodeId: string): string {
    return `${treeId}/${nodeId}`;
  }

  has(treeId: string, nodeId: string): boolean {
    return (this.counts.get(FreshRanks.key(treeId, nodeId)) ?? 0) > 0;
  }

  learned(treeId: string, nodeId: string): void {
    const key = FreshRanks.key(treeId, nodeId);
    this.counts.set(key, (this.counts.get(key) ?? 0) + 1);
  }

  takenBack(treeId: string, nodeId: string): void {
    const key = FreshRanks.key(treeId, nodeId);
    const left = (this.counts.get(key) ?? 0) - 1;
    if (left > 0) this.counts.set(key, left);
    else this.counts.delete(key);
  }

  /** The tree was reset or replaced by a saved build. */
  forget(treeId: string): void {
    for (const key of Array.from(this.counts.keys())) if (key.startsWith(`${treeId}/`)) this.counts.delete(key);
  }
}
