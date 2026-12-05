import qrcode from 'qrcode-generator';
import { t } from '@/i18n';

/**
 * Static Pix QR code drawn as one SVG path on the server (no client library, no innerHTML).
 * Error correction M, as typical for payment codes.
 */
export function PixQr({ payload }: { payload: string }) {
  const qr = qrcode(0, 'M');
  qr.addData(payload, 'Byte');
  qr.make();
  const size = qr.getModuleCount();
  const margin = 4; // quiet zone required by the QR standard
  let d = '';
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (qr.isDark(row, col)) d += `M${col + margin} ${row + margin}h1v1h-1z`;
    }
  }
  const total = size + margin * 2;
  return (
    <svg
      viewBox={`0 0 ${total} ${total}`}
      role="img"
      aria-label={t.pool.qrLabel}
      className="size-48 rounded-lg bg-white"
      shapeRendering="crispEdges"
    >
      <rect width={total} height={total} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}
