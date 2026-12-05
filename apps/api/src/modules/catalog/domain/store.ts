import type { StoreDomain } from './store-domain.js';

export type CollectionPolicy = 'api' | 'structured_data' | 'disabled';

/** A retailer, identified by its domain. Pure data + rules; no persistence concerns. */
export class Store {
  private constructor(
    readonly id: string,
    readonly domain: StoreDomain,
    readonly name: string,
    private policy: CollectionPolicy,
    readonly createdAt: Date,
  ) {}

  static register(props: {
    id: string;
    domain: StoreDomain;
    name: string;
    collectionPolicy: CollectionPolicy;
    now: Date;
  }): Store {
    return new Store(props.id, props.domain, props.name.trim(), props.collectionPolicy, props.now);
  }

  /** Rebuilds an entity from storage without re-running creation rules. */
  static restore(props: {
    id: string;
    domain: StoreDomain;
    name: string;
    collectionPolicy: CollectionPolicy;
    createdAt: Date;
  }): Store {
    return new Store(props.id, props.domain, props.name, props.collectionPolicy, props.createdAt);
  }

  get collectionPolicy(): CollectionPolicy {
    return this.policy;
  }

  get allowsCollection(): boolean {
    return this.policy !== 'disabled';
  }

  disableCollection(): void {
    this.policy = 'disabled';
  }
}
