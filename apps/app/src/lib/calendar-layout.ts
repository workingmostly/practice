/** Shares the width between events that overlap, so each can be seen and opened. */
export function sideBySide<T extends { startMin: number; endMin: number }>(items: T[]) {
  const sorted = [...items].sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin)
  const out: { item: T; column: number; columns: number }[] = []
  let group: typeof out = []
  let ends: number[] = []
  const close = () => {
    for (const g of group) g.columns = ends.length
    group = []
    ends = []
  }
  for (const item of sorted) {
    // Very short events are drawn 20 minutes tall or more, so treat them as that long.
    const end = Math.max(item.endMin, item.startMin + 25)
    if (ends.every((e) => e <= item.startMin)) close()
    let column = ends.findIndex((e) => e <= item.startMin)
    if (column === -1) column = ends.length
    ends[column] = end
    const placed = { item, column, columns: 1 }
    group.push(placed)
    out.push(placed)
  }
  close()
  return out
}
