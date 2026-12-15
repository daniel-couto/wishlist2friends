import { describe, expect, it } from 'vitest';
import {
  isSafetyBriefingAnswerCorrect,
  SAFETY_BRIEFING_VERSION,
  safetyBriefing,
  type SafetyBriefingRole,
} from './safety-briefing.js';

const roles: SafetyBriefingRole[] = ['owner', 'contributor'];

describe('safety briefing', () => {
  it.each(roles)('%s: short, versioned and with one correct answer', (role) => {
    const b = safetyBriefing(role);
    expect(b.role).toBe(role);
    expect(b.version).toBe(SAFETY_BRIEFING_VERSION);
    expect(b.steps.length).toBeGreaterThanOrEqual(3);
    expect(b.steps.length).toBeLessThanOrEqual(4);
    const ids = b.quiz.options.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(b.quiz.correctOptionId);
    expect(b.acknowledgement).toMatch(/não movimenta dinheiro/);
  });

  it('checks answers per role', () => {
    expect(isSafetyBriefingAnswerCorrect('contributor', 'stop')).toBe(true);
    expect(isSafetyBriefingAnswerCorrect('contributor', 'pay')).toBe(false);
    expect(isSafetyBriefingAnswerCorrect('owner', 'verify')).toBe(true);
    expect(isSafetyBriefingAnswerCorrect('owner', 'stop')).toBe(false);
  });

  it('covers the advice the briefing exists for', () => {
    const text = JSON.stringify(safetyBriefing('contributor'));
    expect(text).toMatch(/nome de quem vai receber/);
    expect(text).toMatch(/canal que vocês já usavam/);
    expect(text).toMatch(/Denunciar esta lista/);
    // 2026-12-15: pay only the Pix shown on the owner's pool; WhatsApp is not proof of identity;
    // plan surprises outside the app; friends check accounts among themselves.
    expect(text).toMatch(/só pela chave ou pelo QR code que aparece na vaquinha/);
    expect(text).toMatch(/WhatsApp não é garantia/);
    expect(text).toMatch(/por fora do app/);
    expect(text).toMatch(/Chequem entre vocês/);
  });
});
