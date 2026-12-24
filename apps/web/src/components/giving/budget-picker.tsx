import Link from 'next/link';
import { Button, buttonClass } from '@/components/ui/button';
import { BUDGETS } from '@/lib/budget';
import { formatWholeReais, t } from '@/i18n';

/** Plain links and a GET form: the chosen value lives in the address and works without JavaScript. */
export function BudgetPicker({ budget }: { budget: number }) {
  return (
    <div className="space-y-3">
      <nav aria-label={t.giving.budgetLabel} className="flex flex-wrap gap-2">
        {BUDGETS.map((value) => (
          <Link
            key={value}
            href={`/presentear?ate=${value}`}
            aria-current={value === budget ? 'true' : undefined}
            className={buttonClass(value === budget ? 'primary' : 'secondary')}
          >
            {t.giving.upTo(formatWholeReais(value))}
          </Link>
        ))}
      </nav>
      <form action="/presentear" className="flex flex-wrap items-end gap-2">
        <div>
          <label htmlFor="ate" className="block text-sm font-medium">
            {t.giving.otherBudget}
          </label>
          <input
            id="ate"
            name="ate"
            type="number"
            inputMode="numeric"
            min={1}
            max={100000}
            step={1}
            required
            key={budget}
            defaultValue={budget}
            className="min-h-11 w-32 rounded-lg border border-border bg-surface px-3 py-2 text-base"
          />
        </div>
        <Button type="submit" variant="secondary">
          {t.giving.search}
        </Button>
      </form>
    </div>
  );
}
