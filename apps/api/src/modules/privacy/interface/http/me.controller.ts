import { Controller, Get, Header, UseGuards } from '@nestjs/common';
import type { Me } from '@w2f/contracts';
import { ProblemException } from '../../../../shared/http/problem.js';
import { AuthGuard, User, type CurrentUser } from '../../../identity/interface/http/auth.guard.js';
import { ExportMyData, type DataExport } from '../../application/export-my-data.js';

/**
 * Account endpoints. Account deletion is Better Auth's POST /api/auth/delete-user, which e-mails
 * a confirmation link; deleting the user row cascades to all their data (ADR-0016).
 */
@Controller('v1/me')
@UseGuards(AuthGuard)
export class MeController {
  constructor(private readonly exporter: ExportMyData) {}

  @Get()
  me(@User() user: CurrentUser): Me {
    return { id: user.id, name: user.name, email: user.email, emailVerified: user.emailVerified };
  }

  @Get('export')
  @Header('content-disposition', 'attachment; filename="wishlist2friends-meus-dados.json"')
  @Header('cache-control', 'no-store')
  async export(@User() user: CurrentUser): Promise<DataExport> {
    const data = await this.exporter.execute(user.id);
    if (!data)
      throw new ProblemException({ type: 'not_found', title: 'Conta não encontrada', status: 404 });
    return data;
  }
}
