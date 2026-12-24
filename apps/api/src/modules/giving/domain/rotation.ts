const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });

/** The date in Brazil, as YYYY-MM-DD. The order of ideas is shuffled by it, so it changes daily. */
export function brazilianDay(now: Date): string {
  return day.format(now);
}

/** The Monday that starts the current week in Brazil, as YYYY-MM-DD. */
export function brazilianWeek(now: Date): string {
  const today = new Date(`${brazilianDay(now)}T00:00:00Z`);
  today.setUTCDate(today.getUTCDate() - ((today.getUTCDay() + 6) % 7));
  return today.toISOString().slice(0, 10);
}
