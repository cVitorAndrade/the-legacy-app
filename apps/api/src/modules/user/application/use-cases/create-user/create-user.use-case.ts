import { Injectable } from '@nestjs/common';
import { User } from 'src/modules/user/domain/entities/user.entity';
import { UserRepository } from 'src/modules/user/domain/repositories/user.repository';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { EmailAlreadyInUseError } from '../../errors/email-already-in-use.error';
import { UsernameAlreadyInUse } from '../../errors/username-already-in-use.error';

interface CreateUserRequest {
  name: string;
  email: string;
  username: string;
}

@Injectable()
export class CreateUserUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(createUserRequest: CreateUserRequest) {
    const normalizedEmail = createUserRequest.email.trim().toLowerCase();
    const normalizedUsername = createUserRequest.username.trim();
    const normalizedName = createUserRequest.name.trim();

    const hasUserWithEmail =
      await this.userRepository.findByEmail(normalizedEmail);

    if (hasUserWithEmail) throw new EmailAlreadyInUseError(normalizedEmail);

    const hasUserWithUsername =
      await this.userRepository.findByUsername(normalizedUsername);
    if (hasUserWithUsername) throw new UsernameAlreadyInUse(normalizedUsername);

    const now = this.clock.now();
    const user = new User(
      {
        name: normalizedName,
        email: normalizedEmail,
        username: normalizedUsername,
        createdAt: now,
        updatedAt: now,
      },
      this.random.uuid(),
    );

    await this.userRepository.create(user);

    return user;
  }
}
