/** First clip plus the last three. The middle ones are safe to delete. */
export function keptClipIds(ids: string[]): { keep: string[]; drop: string[] } {
  if (ids.length <= 4) return { keep: ids.slice(), drop: [] };
  const keep = [ids[0], ...ids.slice(-3)];
  const stay = new Set(keep);
  return { keep, drop: ids.filter((id) => !stay.has(id)) };
}
