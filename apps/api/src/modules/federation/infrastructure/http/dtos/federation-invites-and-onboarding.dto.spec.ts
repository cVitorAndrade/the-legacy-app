import { createGlobalValidationPipe } from 'src/shared/infrastructure/http/pipes/create-global-validation-pipe';
import { CreateFederationInviteRequestDto } from './federation-invite.dto';
import {
  AssignClubToMemberRequestDto,
  LockClubDrawRequestDto,
  OpenClubDrawRoundRequestDto,
  ReviewClubPreferenceRequestDto,
  SetClubDrawParticipantCheckinRequestDto,
  SetClubDrawParticipantPotRequestDto,
  SubmitClubChangeRequestDto,
  SubmitClubPreferenceRequestDto,
  SubmitJoinRequestDto,
  UpdateClubDrawModeRequestDto,
} from './federation-onboarding.dto';

describe('Federation Invites & Onboarding DTO Validation (ValidationPipe global)', () => {
  const pipe = createGlobalValidationPipe();
  const validUuidA = '11111111-1111-4111-8111-111111111111';
  const validUuidB = '22222222-2222-4222-8222-222222222222';
  const validUuidC = '33333333-3333-4333-8333-333333333333';
  const validUuidD = '44444444-4444-4444-8444-444444444444';

  it('FED-INV-06 / A12-14: valida limites exatos de label (3..60), maxUses (1..500), expiresInHours (1..2160), UUID de targetClubId e rejeita campo extra', async () => {
    const valid = (await pipe.transform(
      {
        kind: 'club_locked',
        label: '  abc  ',
        targetClubId: validUuidA,
        maxUses: 1,
        expiresInHours: 2160,
      },
      { type: 'body', metatype: CreateFederationInviteRequestDto },
    )) as CreateFederationInviteRequestDto;
    expect(valid.label).toBe('abc');
    expect(valid.targetClubId).toBe(validUuidA);

    await expect(
      pipe.transform(
        { kind: 'general', label: '     ' },
        { type: 'body', metatype: CreateFederationInviteRequestDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        {
          kind: 'club_locked',
          label: 'Vaga Arsenal',
          targetClubId: 'not-a-uuid',
        },
        { type: 'body', metatype: CreateFederationInviteRequestDto },
      ),
    ).rejects.toThrow();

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

  it('FED-MEM-04, FED-MEM-10, FED-MEM-12 & A12-14: valida UUIDs e limites de preferências, atribuição, mensagem e justificativa', async () => {
    const okPref = (await pipe.transform(
      {
        preferredClubIds: [validUuidA, validUuidB],
        anyAvailableClub: false,
      },
      { type: 'body', metatype: SubmitClubPreferenceRequestDto },
    )) as SubmitClubPreferenceRequestDto;
    expect(okPref.preferredClubIds).toEqual([validUuidA, validUuidB]);

    await expect(
      pipe.transform(
        {
          preferredClubIds: ['not-a-uuid'],
          anyAvailableClub: false,
        },
        { type: 'body', metatype: SubmitClubPreferenceRequestDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        {
          preferredClubIds: [validUuidA, validUuidB, validUuidC, validUuidD],
          anyAvailableClub: false,
        },
        { type: 'body', metatype: SubmitClubPreferenceRequestDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        { decision: 'approve', clubId: 'not-a-uuid' },
        { type: 'body', metatype: ReviewClubPreferenceRequestDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        { clubId: 'not-a-uuid' },
        { type: 'body', metatype: AssignClubToMemberRequestDto },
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
        { requestedClubId: 'invalid-uuid', reason: 'ok' },
        { type: 'body', metatype: SubmitClubChangeRequestDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        { reason: 'y'.repeat(241) },
        { type: 'body', metatype: SubmitClubChangeRequestDto },
      ),
    ).rejects.toThrow();
  });

  it('FED-MEM-05 (A13-02, A13-03, A13-08, A13-11): valida DTOs de club_draw cego multi-rodada, potes e adminTag sem caracteres de controle', async () => {
    const okLock = (await pipe.transform(
      { adminTag: 'S1-RODADA-01' },
      { type: 'body', metatype: LockClubDrawRequestDto },
    )) as LockClubDrawRequestDto;
    expect(okLock.adminTag).toBe('S1-RODADA-01');

    // Rejeita expectedFingerprint legado (forbidNonWhitelisted)
    await expect(
      pipe.transform(
        { expectedFingerprint: 'ABCD-1234-EF01' },
        { type: 'body', metatype: LockClubDrawRequestDto },
      ),
    ).rejects.toThrow();

    // Rejeita adminTag > 40 chars ou com caracteres de controle
    await expect(
      pipe.transform(
        { adminTag: 'z'.repeat(41) },
        { type: 'body', metatype: LockClubDrawRequestDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        { adminTag: 'TAG\nINJECAO' },
        { type: 'body', metatype: LockClubDrawRequestDto },
      ),
    ).rejects.toThrow();

    const okMode = (await pipe.transform(
      { drawMode: 'division_pots' },
      { type: 'body', metatype: UpdateClubDrawModeRequestDto },
    )) as UpdateClubDrawModeRequestDto;
    expect(okMode.drawMode).toBe('division_pots');

    await expect(
      pipe.transform(
        { drawMode: 'invalid_mode' },
        { type: 'body', metatype: UpdateClubDrawModeRequestDto },
      ),
    ).rejects.toThrow();

    const okRound = (await pipe.transform(
      { drawMode: 'top_down_divisions' },
      { type: 'body', metatype: OpenClubDrawRoundRequestDto },
    )) as OpenClubDrawRoundRequestDto;
    expect(okRound.drawMode).toBe('top_down_divisions');

    const okCheckin = (await pipe.transform(
      { checkedIn: true, potDivisionId: validUuidA },
      { type: 'body', metatype: SetClubDrawParticipantCheckinRequestDto },
    )) as SetClubDrawParticipantCheckinRequestDto;
    expect(okCheckin.potDivisionId).toBe(validUuidA);

    await expect(
      pipe.transform(
        { checkedIn: true, potDivisionId: 'invalid-div' },
        { type: 'body', metatype: SetClubDrawParticipantCheckinRequestDto },
      ),
    ).rejects.toThrow();

    const okClearPot = (await pipe.transform(
      { potDivisionId: null },
      { type: 'body', metatype: SetClubDrawParticipantPotRequestDto },
    )) as SetClubDrawParticipantPotRequestDto;
    expect(okClearPot.potDivisionId).toBeNull();

    await expect(
      pipe.transform(
        { potDivisionId: 'not-uuid' },
        { type: 'body', metatype: SetClubDrawParticipantPotRequestDto },
      ),
    ).rejects.toThrow();
  });
});
