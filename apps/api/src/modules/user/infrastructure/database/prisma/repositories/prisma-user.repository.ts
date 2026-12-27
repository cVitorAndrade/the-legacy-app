import { Injectable } from '@nestjs/common';
import { EmailAlreadyInUseError } from 'src/modules/user/application/errors/email-already-in-use.error';
import { UsernameAlreadyInUse } from 'src/modules/user/application/errors/username-already-in-use.error';
import { User } from 'src/modules/user/domain/entities/user.entity';
import { UserRepository } from 'src/modules/user/domain/repositories/user.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaUserMapper } from '../mappers/prisma-user.mapper';

type UserUniqueConflictField = 'email' | 'username' | null;

function extractUniqueConflictField(error: unknown): UserUniqueConflictField {
  if (typeof error !== 'object' || error === null) {
    return null;
  }

  const candidate = error as {
    code?: unknown;
    message?: unknown;
    meta?: {
      target?: unknown;
      driverAdapterError?: {
        cause?: {
          originalMessage?: unknown;
          constraint?: {
            fields?: unknown;
            index?: unknown;
          };
        };
      };
    };
  };

  if (candidate.code !== 'P2002') {
    return null;
  }

  const hints: string[] = [];

  const target = candidate.meta?.target;
  if (Array.isArray(target)) {
    for (const item of target) {
      if (typeof item === 'string') hints.push(item.toLowerCase());
    }
  } else if (typeof target === 'string') {
    hints.push(target.toLowerCase());
  }

  const adapterCause = candidate.meta?.driverAdapterError?.cause;
  const adapterFields = adapterCause?.constraint?.fields;
  if (Array.isArray(adapterFields)) {
    for (const item of adapterFields) {
      if (typeof item === 'string') hints.push(item.toLowerCase());
    }
  }
  if (typeof adapterCause?.constraint?.index === 'string') {
    hints.push(adapterCause.constraint.index.toLowerCase());
  }
  if (typeof adapterCause?.originalMessage === 'string') {
    hints.push(adapterCause.originalMessage.toLowerCase());
  }
  if (typeof candidate.message === 'string') {
    hints.push(candidate.message.toLowerCase());
  }

  const joined = hints.join(' ');
  if (joined.includes('email')) {
    return 'email';
  }
  if (joined.includes('username')) {
    return 'username';
  }

  return null;
}

@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async create(user: User): Promise<void> {
    const prismaUser = PrismaUserMapper.toPersistence(user);
    try {
      await this.prismaService.user.create({
        data: prismaUser,
      });
    } catch (error: unknown) {
      const conflictField = extractUniqueConflictField(error);
      if (conflictField === 'email') {
        throw new EmailAlreadyInUseError(user.email);
      }
      if (conflictField === 'username') {
        throw new UsernameAlreadyInUse(user.username);
      }
      throw error;
    }
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalized = email.trim();
    const prismaUser = await this.prismaService.user.findFirst({
      where: {
        email: {
          equals: normalized,
          mode: 'insensitive',
        },
      },
    });
    if (!prismaUser) return null;

    return PrismaUserMapper.toDomain(prismaUser);
  }

  async findByUsername(username: string): Promise<User | null> {
    const normalized = username.trim();
    const prismaUser = await this.prismaService.user.findFirst({
      where: {
        username: {
          equals: normalized,
          mode: 'insensitive',
        },
      },
    });
    if (!prismaUser) return null;

    return PrismaUserMapper.toDomain(prismaUser);
  }

  async findById(id: string): Promise<User | null> {
    const prismaUser = await this.prismaService.user.findUnique({
      where: {
        id,
      },
    });
    if (!prismaUser) return null;

    return PrismaUserMapper.toDomain(prismaUser);
  }
}
