import { t } from '@/i18n';

export default function RequestLinkGone() {
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">{t.askFriendship.goneTitle}</h2>
      <p className="text-muted">{t.askFriendship.goneBody}</p>
    </div>
  );
}
