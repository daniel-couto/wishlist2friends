'use client';

import { GIFT_NOTE_MAX, hasLink, type WrittenGiftNote } from '@w2f/contracts';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { TextAreaField } from '@/components/ui/field';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { formatDate, t } from '@/i18n';

/**
 * The note that goes with a reserved gift (ADR-0049). The owner sees nothing until the giver says it was
 * delivered, so delivering asks for confirmation.
 */
export function GiftNote({
  itemId,
  title,
  toName,
  note,
  canDeliver,
}: {
  /** null when the owner deleted the item: the note can still be delivered, not changed. */
  itemId: string | null;
  title: string;
  toName: string;
  note: WrittenGiftNote | null;
  canDeliver: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState(note?.message ?? '');
  const [fieldError, setFieldError] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const suffix = <span className="sr-only">{t.reservations.of(title)}</span>;

  if (note?.deliveredAt) {
    return <p className="text-sm text-muted">{t.notes.delivered(formatDate(note.deliveredAt))}</p>;
  }

  async function run(call: () => Promise<void>) {
    setPending(true);
    setError(null);
    try {
      await call();
      setEditing(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
      router.refresh();
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    const text = message.trim();
    const problem = !text ? t.notes.empty : hasLink(text) ? t.notes.noLinks : undefined;
    setFieldError(problem);
    if (problem) return;
    void run(() =>
      clientFetch(`/v1/gift-notes/items/${itemId}`, { method: 'PUT', body: { message: text } }),
    );
  }

  function deliver(id: string) {
    if (!window.confirm(t.notes.deliverConfirm(toName))) return;
    void run(() => clientFetch(`/v1/gift-notes/${id}/deliver`, { method: 'POST' }));
  }

  function remove(id: string) {
    if (!window.confirm(t.notes.removeConfirm)) return;
    void run(async () => {
      await clientFetch(`/v1/gift-notes/${id}`, { method: 'DELETE' });
      setMessage('');
    });
  }

  return (
    <div className="space-y-2">
      {editing ? (
        <form onSubmit={save} className="space-y-3" noValidate>
          <TextAreaField
            label={t.notes.label(toName)}
            hint={t.notes.hint(toName)}
            error={fieldError}
            value={message}
            maxLength={GIFT_NOTE_MAX}
            onChange={(event) => setMessage(event.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pending}>
              {t.notes.save}
            </Button>
            <Button
              variant="ghost"
              disabled={pending}
              onClick={() => {
                setMessage(note?.message ?? '');
                setFieldError(undefined);
                setEditing(false);
              }}
            >
              {t.notes.cancel}
            </Button>
          </div>
        </form>
      ) : note ? (
        <>
          <p className="text-sm font-medium">{t.notes.yours}</p>
          <p className="border-l-2 border-accent pl-3 text-sm break-words whitespace-pre-line">
            {note.message}
          </p>
          <p className="text-sm text-muted">
            {canDeliver ? t.notes.secret(toName) : t.notes.deliverLater(toName)}
          </p>
          <div className="flex flex-wrap gap-2">
            {canDeliver ? (
              <Button disabled={pending} onClick={() => deliver(note.id)}>
                {t.notes.deliver}
                {suffix}
              </Button>
            ) : null}
            {itemId ? (
              <Button variant="ghost" disabled={pending} onClick={() => setEditing(true)}>
                {t.notes.edit}
                {suffix}
              </Button>
            ) : null}
            <Button variant="ghost" disabled={pending} onClick={() => remove(note.id)}>
              {t.notes.remove}
              {suffix}
            </Button>
          </div>
        </>
      ) : (
        <Button variant="secondary" onClick={() => setEditing(true)}>
          {t.notes.write}
          {suffix}
        </Button>
      )}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
