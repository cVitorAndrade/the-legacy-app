import { Injectable } from '@nestjs/common';
import { InactiveUserError } from 'src/modules/auth/application/errors/inactive-user.error';
import { FindUserByIdUseCase } from 'src/modules/user/application/use-cases/find-user-by-id/find-user-by-id.use-case';
import { UserRole } from 'src/modules/user/domain/enums/user-role.enum';
import { UserStatus } from 'src/modules/user/domain/enums/user-status.enum';

export interface GetCurrentUserRequest {
  userId: string;
}

export interface GetCurrentUserResponse {
  user: {
    id: string;
    email: string;
    name: string;
    username: string;
    role: UserRole;
  };
}

@Injectable()
export class GetCurrentUserUseCase {
  constructor(private readonly findUserByIdUseCase: FindUserByIdUseCase) {}

  async execute(
    request: GetCurrentUserRequest,
  ): Promise<GetCurrentUserResponse> {
    // Regra: IDN-DEL-01 / IDN-AUT-02 — valida estado real do usuário no banco e devolve projeção segura
    const user = await this.findUserByIdUseCase.execute({
      id: request.userId,
    });

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new InactiveUserError();
    }

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        username: user.username,
        role: user.role,
      },
    };
  }
}
