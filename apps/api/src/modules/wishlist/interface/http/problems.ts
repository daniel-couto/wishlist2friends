import { ProblemException } from '../../../../shared/http/problem.js';
import type { WishlistError } from '../../application/errors.js';

export function toProblem(error: WishlistError): ProblemException {
  switch (error.kind) {
    case 'not_found':
      return new ProblemException({
        type: 'not_found',
        title: 'Lista ou item não encontrado',
        status: 404,
      });
    case 'owner_cannot_reserve':
      return new ProblemException({
        type: 'owner_cannot_reserve',
        title: 'Você não pode reservar itens da sua própria lista',
        status: 409,
      });
    case 'exceeds_desired_quantity':
      return new ProblemException({
        type: 'exceeds_desired_quantity',
        title: 'Esse item já foi reservado por outras pessoas',
        status: 409,
      });
    case 'too_many_items':
      return new ProblemException({
        type: 'too_many_items',
        title: 'A lista atingiu o limite de itens',
        status: 422,
      });
  }
}
