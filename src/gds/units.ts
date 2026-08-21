/** Converts a value in microns to database units (1 dbu = 1 nm). */
export function umToDbu(valueUm: number): number {
  return Math.round(valueUm * 1000);
}
