import { Body, Controller, Delete, Get, HttpCode, Put, UseGuards } from '@nestjs/common';
import {
  PaymentDetailsRequestSchema,
  type MyPaymentDetails,
  type PaymentDetailsRequest,
} from '@w2f/contracts';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { AuthGuard, User, type CurrentUser } from '../../../identity/interface/http/auth.guard.js';
import { PaymentDetailsService } from '../../application/payment-details.js';
import { toMyPaymentDetailsDto, toPoolProblem } from './mappers.js';

@Controller('v1/me/payment-details')
@UseGuards(AuthGuard)
export class PaymentDetailsController {
  constructor(private readonly service: PaymentDetailsService) {}

  @Get()
  async get(@User() user: CurrentUser): Promise<MyPaymentDetails> {
    return toMyPaymentDetailsDto(await this.service.get(user.id));
  }

  @Put()
  async set(
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(PaymentDetailsRequestSchema)) body: PaymentDetailsRequest,
  ): Promise<MyPaymentDetails> {
    const r = await this.service.set(user.id, user.sessionCreatedAt, body);
    if (!r.ok) throw toPoolProblem(r.error);
    return toMyPaymentDetailsDto(r.value);
  }

  @Delete()
  @HttpCode(204)
  async remove(@User() user: CurrentUser): Promise<void> {
    await this.service.remove(user.id);
  }
}
