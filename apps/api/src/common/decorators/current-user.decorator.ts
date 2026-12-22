import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { UserRole } from '@rentup/shared';

export interface AuthenticatedUser {
  id: string;
  phoneE164: string;
  role: UserRole;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser | undefined => {
    const request = ctx.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    return request.user;
  }
);
