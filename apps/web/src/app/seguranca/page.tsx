import type { Metadata } from 'next';
import { safetyBriefing, type SafetyBriefingRole } from '@w2f/domain';
import { t } from '@/i18n';

export const metadata: Metadata = {
  title: t.safety.pageTitle,
  description: t.safety.pageDescription,
  robots: { index: true, follow: true },
};

function Section({ role, heading }: { role: SafetyBriefingRole; heading: string }) {
  const b = safetyBriefing(role);
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">{heading}</h2>
      {b.steps.map((step) => (
        <div key={step.title} className="space-y-2">
          <h3 className="font-semibold">{step.title}</h3>
          {step.paragraphs.map((p) => (
            <p key={p} className="leading-relaxed">
              {p}
            </p>
          ))}
        </div>
      ))}
    </section>
  );
}

/** The same text as the in-app briefing (ADR-0034), open to anyone. */
export default function SafetyPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">{t.safety.pageTitle}</h1>
        <p className="text-muted">{t.safety.pageDescription}</p>
      </header>
      <Section role="contributor" heading={t.safety.contributorHeading} />
      <Section role="owner" heading={t.safety.ownerHeading} />
    </article>
  );
}
