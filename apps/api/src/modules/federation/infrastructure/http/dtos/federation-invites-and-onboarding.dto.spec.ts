import { createGlobalValidationPipe } from 'src/shared/infrastructure/http/pipes/create-global-validation-pipe';
import { CreateFederationInviteRequestDto } from './federation-invite.dto';
import {
  SubmitClubChangeRequestDto,
  SubmitClubPreferenceRequestDto,
  SubmitJoinRequestDto,
  UpdateClubDrawSeedRequestDto,
} from './federation-onboarding.dto';

describe('Federation Invites & Onboarding DTO Validation (ValidationPipe global)', () => {
  const pipe = createGlobalValidationPipe();

  it('FED-INV-06: valida limites exatos de label (3..60), maxUses (1..500), expiresInHours (1..2160) e rejeita campo extra', async () => {
    const valid = (await pipe.transform(
      {
        kind: 'general',
        label: 'abc',
        maxUses: 500,
        expiresInHours: 2160,
      },
      { type: 'body', metatype: CreateFederationInviteRequestDto },
    )) as CreateFederationInviteRequestDto;
    expect(valid.label).toBe('abc');

    await expect(
      pipe.transform(
        { kind: 'general', label: 'ab' },
        { type: 'body', metatype: CreateFederationInviteRequestDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        { kind: 'general', label: 'a'.repeat(61) },
        { type: 'body', metatype: CreateFederationInviteRequestDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        { kind: 'general', label: 'Convite Ok', maxUses: 501 },
        { type: 'body', metatype: CreateFederationInviteRequestDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        { kind: 'general', label: 'Convite Ok', expiresInHours: 2161 },
        { type: 'body', metatype: CreateFederationInviteRequestDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        { kind: 'general', label: 'Convite Ok', hackerField: true },
        { type: 'body', metatype: CreateFederationInviteRequestDto },
      ),
    ).rejects.toThrow();
  });

  it('FED-MEM-04, FED-MEM-05, FED-MEM-10 & FED-MEM-12: valida limites exatos de preferências, mensagem, justificativa e seed', async () => {
    await expect(
      pipe.transform(
        {
          preferredClubIds: ['c1', 'c2', 'c3', 'c4'],
          anyAvailableClub: false,
        },
        { type: 'body', metatype: SubmitClubPreferenceRequestDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        { message: 'x'.repeat(241) },
        { type: 'body', metatype: SubmitJoinRequestDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        { reason: 'y'.repeat(241) },
        { type: 'body', metatype: SubmitClubChangeRequestDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        { seed: 'z'.repeat(41) },
        { type: 'body', metatype: UpdateClubDrawSeedRequestDto },
      ),
    ).rejects.toThrow();

    const okSeed = (await pipe.transform(
      { seed: 'z'.repeat(40) },
      { type: 'body', metatype: UpdateClubDrawSeedRequestDto },
    )) as UpdateClubDrawSeedRequestDto;
    expect(okSeed.seed).toHaveLength(40);
  });
});
