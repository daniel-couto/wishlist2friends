'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { safetyBriefing, type SafetyBriefingRole } from '@w2f/domain';
import { Button } from '@/components/ui/button';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { t } from '@/i18n';

/**
 * The pool safety briefing (ADR-0035): a few short screens, one check question, then the
 * acceptance, which the api stores with the text version and the date. The api enforces it, so
 * closing the dialog only postpones the action that needed it.
 */
export function SafetyBriefingDialog({
  role,
  onAccepted,
  onClose,
}: {
  role: SafetyBriefingRole;
  onAccepted: () => void;
  onClose: () => void;
}) {
  const briefing = safetyBriefing(role);
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const quizStep = briefing.steps.length;
  const total = briefing.steps.length + 1;
  const current = briefing.steps[step];
  const correct = checked && answer === briefing.quiz.correctOptionId;

  async function accept() {
    setPending(true);
    setError(null);
    try {
      await clientFetch(`/v1/safety-briefings/${role}/acceptance`, {
        method: 'POST',
        body: { version: briefing.version, answerId: answer },
      });
      ref.current?.close();
      onAccepted();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-xl border border-border bg-background p-0 text-foreground backdrop:bg-black/50"
    >
      <div className="space-y-4 p-5">
        <div className="space-y-1">
          <p className="text-sm text-muted">{t.safety.stepOf(step + 1, total)}</p>
          <h2 id={titleId} className="text-lg font-semibold">
            {briefing.title}
          </h2>
        </div>

        {current ? (
          <section aria-live="polite" className="space-y-2">
            <h3 className="font-semibold">{current.title}</h3>
            {current.paragraphs.map((p) => (
              <p key={p} className="text-sm leading-relaxed">
                {p}
              </p>
            ))}
          </section>
        ) : (
          <fieldset className="space-y-3">
            <legend className="mb-2 font-semibold">{briefing.quiz.question}</legend>
            {briefing.quiz.options.map((o) => (
              <label
                key={o.id}
                className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-border p-3 text-sm has-[:checked]:border-accent"
              >
                <input
                  type="radio"
                  name="safety-quiz"
                  value={o.id}
                  checked={answer === o.id}
                  onChange={() => {
                    setAnswer(o.id);
                    setChecked(false);
                  }}
                  className="mt-0.5"
                />
                <span>{o.text}</span>
              </label>
            ))}
            <p role="status" className="text-sm">
              {checked ? (
                <span className={correct ? 'text-success' : 'text-danger'}>
                  {correct ? t.safety.right : t.safety.wrong} {briefing.quiz.explanation}
                </span>
              ) : null}
            </p>
            {correct ? (
              <p className="rounded-lg bg-surface p-3 text-sm">{briefing.acknowledgement}</p>
            ) : null}
          </fieldset>
        )}

        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap justify-between gap-2">
          <Button variant="ghost" onClick={() => ref.current?.close()}>
            {t.safety.later}
          </Button>
          <div className="flex gap-2">
            {step > 0 ? (
              <Button variant="secondary" onClick={() => setStep(step - 1)}>
                {t.safety.back}
              </Button>
            ) : null}
            {step < quizStep ? (
              <Button onClick={() => setStep(step + 1)}>{t.safety.next}</Button>
            ) : correct ? (
              <Button onClick={accept} disabled={pending}>
                {t.safety.accept}
              </Button>
            ) : (
              <Button onClick={() => setChecked(true)} disabled={answer === null}>
                {t.safety.check}
              </Button>
            )}
          </div>
        </div>
        <p className="text-xs text-muted">
          <a href="/seguranca" target="_blank" className="underline">
            {t.safety.readAll}
          </a>
        </p>
      </div>
    </dialog>
  );
}
