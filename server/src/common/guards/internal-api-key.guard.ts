import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

@Injectable()
export class InternalApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const expected = process.env.INTERNAL_API_KEY?.trim();
    if (!expected) {
      if (process.env.NODE_ENV === 'production') {
        throw new UnauthorizedException('INTERNAL_API_KEY non configurée');
      }
      return true;
    }

    const req = context.switchToHttp().getRequest<Request>();
    const provided = req.header('x-api-key')?.trim();
    if (!provided || provided !== expected) {
      throw new UnauthorizedException('Clé API interne invalide');
    }
    return true;
  }
}
