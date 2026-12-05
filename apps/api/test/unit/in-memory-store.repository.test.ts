import { InMemoryStoreRepository } from '../../src/modules/catalog/infrastructure/in-memory-store.repository.js';
import { storeRepositoryContract } from '../support/store-repository.contract.js';

storeRepositoryContract('in-memory', () => Promise.resolve(new InMemoryStoreRepository()));
