import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import {
  MergeProductsRequestSchema,
  type MergeProductsRequest,
  type ProductRef,
} from '@w2f/contracts';
import { AdminTokenGuard } from '../../../../shared/http/admin-token.guard.js';
import { ProblemException } from '../../../../shared/http/problem.js';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { ProductAdmin, type ProductAdminError } from '../../application/product-admin.js';

function toProblem(error: ProductAdminError): ProblemException {
  return error.kind === 'not_found'
    ? new ProblemException({ type: 'not_found', title: 'Product or offer not found', status: 404 })
    : ProblemException.badRequest('same_product', 'Cannot merge a product into itself');
}

/** Maintainer-only catalog corrections (ADR-0020). */
@Controller('v1/admin')
@UseGuards(AdminTokenGuard)
export class ProductAdminController {
  constructor(private readonly admin: ProductAdmin) {}

  @Post('products/:productId/merge')
  @HttpCode(200)
  async merge(
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Body(new ZodValidationPipe(MergeProductsRequestSchema)) body: MergeProductsRequest,
  ): Promise<ProductRef> {
    const r = await this.admin.merge(productId, body.intoProductId);
    if (!r.ok) throw toProblem(r.error);
    return r.value;
  }

  @Post('offers/:offerId/split')
  @HttpCode(200)
  async split(@Param('offerId', new ParseUUIDPipe()) offerId: string): Promise<ProductRef> {
    const r = await this.admin.splitOffer(offerId);
    if (!r.ok) throw toProblem(r.error);
    return r.value;
  }
}
