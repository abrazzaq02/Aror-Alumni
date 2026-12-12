/** Escape user input for use inside a PostgREST ilike pattern. */
export function likePattern(input: string) {
  const cleaned = input
    .trim()
    .slice(0, 80)
    .replace(/[\\%_]/g, (m) => `\\${m}`);
  return `%${cleaned}%`;
}
