'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { formatDate, t } from '@/i18n';

export function CopyLinkField(props: {
  id: string;
  link: string;
  expiresAt: string;
  label: string;
  copyLabel: string;
  copiedLabel: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium" htmlFor={props.id}>
        {props.label}
      </label>
      <input
        id={props.id}
        readOnly
        value={props.link}
        className="block min-h-11 w-full rounded-lg border border-border bg-background px-3 font-mono text-sm"
        onFocus={(e) => e.currentTarget.select()}
      />
      <p className="text-sm text-muted">{t.friends.inviteExpires(formatDate(props.expiresAt))}</p>
      <Button
        variant="secondary"
        onClick={async () => {
          await navigator.clipboard.writeText(props.link);
          setCopied(true);
        }}
      >
        {props.copyLabel}
      </Button>
      <p role="status" className="text-sm text-success">
        {copied ? props.copiedLabel : ''}
      </p>
    </div>
  );
}
