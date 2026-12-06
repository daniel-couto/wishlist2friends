import type { MetadataRoute } from 'next';
import { locale, t } from '@/i18n';

/** Makes the site installable (ADR-0028). Colors match the design tokens in globals.css. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: t.app.name,
    short_name: t.app.name,
    description: t.app.tagline,
    lang: locale,
    start_url: '/listas',
    scope: '/',
    display: 'standalone',
    background_color: '#fbfaf8',
    theme_color: '#b4235a',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
