'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { SelectField, TextAreaField } from '@/components/ui/field';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { formText } from '@/lib/form';
import { t } from '@/i18n';

export function ReportButton({ path, label = t.report.open }: { path: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (sent) {
    return (
      <p role="status" className="text-sm text-success">
        {t.report.sent}
      </p>
    );
  }
  if (!open) {
    return (
      <Button variant="ghost" className="text-muted" onClick={() => setOpen(true)}>
        {label}
      </Button>
    );
  }
  return (
    <form
      aria-label={t.report.title}
      className="space-y-3 rounded-lg border border-border p-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        try {
          await clientFetch(path, {
            method: 'POST',
            body: { reason: formText(form, 'reason'), details: formText(form, 'details') || null },
          });
          setSent(true);
        } catch (err) {
          setError(errorMessage(err));
        }
      }}
    >
      <SelectField
        label={t.report.reason}
        name="reason"
        options={Object.entries(t.report.reasons).map(([value, text]) => ({ value, label: text }))}
      />
      <TextAreaField label={t.report.details} name="details" maxLength={1000} />
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" variant="danger">
          {t.report.send}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          {t.report.cancel}
        </Button>
      </div>
    </form>
  );
}
