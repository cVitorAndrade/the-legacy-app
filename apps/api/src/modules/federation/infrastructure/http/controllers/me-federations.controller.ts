import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { ListUserFederationsUseCase } from 'src/modules/federation/application/use-cases/list-user-federations/list-user-federations.use-case';
import type { AuthenticatedUser } from 'src/shared/application/authorization/types/authenticated-user.type';
import { CurrentUser } from 'src/shared/infrastructure/http/decorators/current-user.decorator';

@Controller('me')
export class MeFederationsController {
  constructor(
    private readonly listUserFederationsUseCase: ListUserFederationsUseCase,
  ) {}

  @Get('federations')
  @HttpCode(HttpStatus.OK)
  async listMyFederations(@CurrentUser() user: AuthenticatedUser) {
    const result = await this.listUserFederationsUseCase.execute({
      userId: user.id,
      userName: user.name,
      username: user.username,
    });

    return {
      memberships: result.memberships,
      pendingJoinRequests: result.pendingJoinRequests,
    };
  }
}
