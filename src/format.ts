/** Mimics Python's `:g` format (6 significant digits, no trailing zeros). */
export function formatG(n: number): string {
  return Number(n.toPrecision(6)).toString();
}
