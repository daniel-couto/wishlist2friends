import 'server-only';
import { connection } from 'next/server';
import type { LegalContext } from '@/i18n/legal.pt-BR';

/**
 * Who runs the service and how to reach them, read at request time so the same image serves any
 * operator. Unset values render as a visible placeholder instead of failing the page, so a
 * forgotten variable shows up on review rather than as an outage (deploy guide, step "legal").
 */
export async function legalContext(): Promise<LegalContext> {
  await connection();
  return {
    operator: process.env.LEGAL_OPERATOR_NAME?.trim() || '[nome do responsável não configurado]',
    contactEmail: process.env.CONTACT_EMAIL?.trim() || '[e-mail de contato não configurado]',
  };
}
