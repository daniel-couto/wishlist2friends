import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { WriteGiftNoteSchema, type GiftNoteBox, type WriteGiftNote } from '@w2f/contracts';
import type { Result } from '@w2f/domain';
import { ProblemException } from '../../../../shared/http/problem.js';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { AuthGuard, User, type CurrentUser } from '../../../identity/interface/http/auth.guard.js';
import { GiftNotes, type GiftNoteError } from '../../application/gift-notes.js';

const uuid = new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 });

const PROBLEMS: Record<GiftNoteError, { title: string; status: number }> = {
  not_found: { title: 'Bilhete ou reserva não encontrado', status: 404 },
  already_delivered: { title: 'Este bilhete já foi entregue', status: 409 },
  not_friends: { title: 'O bilhete só chega a quem é seu amigo aqui', status: 409 },
};

function orThrow(result: Result<void, GiftNoteError>): void {
  if (!result.ok) throw new ProblemException({ type: result.error, ...PROBLEMS[result.error] });
}

/** Notes that go with a gift, shown to the recipient only after delivery (ADR-0049). */
@Controller('v1/gift-notes')
@UseGuards(AuthGuard)
export class GiftNotesController {
  constructor(private readonly notes: GiftNotes) {}

  @Get()
  @Header('cache-control', 'private, no-store')
  async box(@User() user: CurrentUser): Promise<GiftNoteBox> {
    const { written, received } = await this.notes.box(user.id);
    return {
      written: written.map((n) => ({ ...n, deliveredAt: n.deliveredAt?.toISOString() ?? null })),
      received: received.map((n) => ({ ...n, deliveredAt: n.deliveredAt.toISOString() })),
    };
  }

  @Put('items/:itemId')
  @HttpCode(204)
  async write(
    @Param('itemId', uuid) itemId: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(WriteGiftNoteSchema)) body: WriteGiftNote,
  ): Promise<void> {
    orThrow(await this.notes.write(user.id, itemId, body.message));
  }

  @Post(':id/deliver')
  @HttpCode(204)
  async deliver(@Param('id', uuid) id: string, @User() user: CurrentUser): Promise<void> {
    orThrow(await this.notes.deliver(user.id, id));
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', uuid) id: string, @User() user: CurrentUser): Promise<void> {
    orThrow(await this.notes.remove(user.id, id));
  }
}
