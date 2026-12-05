/** A fact that happened in one module and that other modules may react to (ADR-0015). */
export interface DomainEvent<TPayload = unknown> {
  readonly id: string;
  readonly type: string;
  readonly occurredAt: Date;
  readonly payload: TPayload;
}
