import type { ReactNode } from 'react';
import type { LegalDocument } from '@/i18n/legal.pt-BR';
import { formatDate, t } from '@/i18n';

export function LegalDocumentView({ doc, children }: { doc: LegalDocument; children?: ReactNode }) {
  return (
    <article className="max-w-2xl space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">{doc.title}</h1>
        <p className="text-sm text-muted">
          {t.legal.updatedAt(formatDate(`${doc.updatedAt}T12:00:00Z`))}
        </p>
      </header>
      {children}
      {doc.sections.map((section) => (
        <section key={section.heading} className="space-y-2">
          <h2 className="text-lg font-semibold">{section.heading}</h2>
          {section.paragraphs?.map((p) => (
            <p key={p} className="leading-relaxed">
              {p}
            </p>
          ))}
          {section.items ? (
            <ul className="list-disc space-y-1 pl-5 leading-relaxed">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
    </article>
  );
}
