export const BUDGETS = [30, 50, 100, 200] as const;
export const DEFAULT_BUDGET = 50;
const MAX_BUDGET = 100_000;

/** Whole reais from the `ate` query parameter; anything odd falls back to the default. */
export function parseBudget(value: string | string[] | undefined): number {
  if (typeof value !== 'string' || !/^\d{1,6}$/.test(value.trim())) return DEFAULT_BUDGET;
  const reais = Number(value);
  return reais >= 1 && reais <= MAX_BUDGET ? reais : DEFAULT_BUDGET;
}
