import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  RegisterStoreRequestSchema,
  type RegisterStoreRequest,
  type Store as StoreDto,
  type StoreList,
} from '@w2f/contracts';
import { AdminTokenGuard } from '../../../../shared/http/admin-token.guard.js';
import { ProblemException } from '../../../../shared/http/problem.js';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { ListStores } from '../../application/list-stores.js';
import { RegisterStore } from '../../application/register-store.js';
import type { Store } from '../../domain/store.js';

const toDto = (s: Store): StoreDto => ({
  id: s.id,
  domain: s.domain,
  name: s.name,
  collectionPolicy: s.collectionPolicy,
  createdAt: s.createdAt.toISOString(),
});

/** Thin adapter: parse input, call a use case, map the Result to HTTP. No business rules here. */
@Controller('v1/stores')
export class StoresController {
  constructor(
    private readonly registerStore: RegisterStore,
    private readonly listStores: ListStores,
  ) {}

  @Get()
  async list(): Promise<StoreList> {
    const items = await this.listStores.execute();
    return { items: items.map(toDto) };
  }

  @Post()
  @UseGuards(AdminTokenGuard)
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body(new ZodValidationPipe(RegisterStoreRequestSchema)) body: RegisterStoreRequest,
  ): Promise<StoreDto> {
    const result = await this.registerStore.execute(body);
    if (result.ok) return toDto(result.value);
    switch (result.error.kind) {
      case 'invalid_store_domain':
        throw ProblemException.badRequest('invalid_store_domain', 'Invalid store domain', [
          { path: 'domain', message: 'Not a valid domain' },
        ]);
      case 'store_already_registered':
        throw ProblemException.conflict(
          'store_already_registered',
          'Store already registered',
          result.error.domain,
        );
    }
  }
}
