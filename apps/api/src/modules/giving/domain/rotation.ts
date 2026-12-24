const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });

/** The date in Brazil, as YYYY-MM-DD. The order of ideas is shuffled by it, so it changes daily. */
export function brazilianDay(now: Date): string {
  return day.format(now);
}
