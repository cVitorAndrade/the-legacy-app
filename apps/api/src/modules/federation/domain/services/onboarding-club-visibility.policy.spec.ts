import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  canViewerSeeOnboardingClubBudget,
  resolveSeasonBalanceVisibility,
} from './onboarding-club-visibility.policy';

describe('onboarding-club-visibility.policy (FIN-AUT-01, A12-09)', () => {
  it('FIN-AUT-01 (A12-09): em public todos enxergam saldos; em club_and_admins apenas clubes vagos, OWNER/ADMIN e próprio clube são visíveis', () => {
    expect(
      canViewerSeeOnboardingClubBudget({
        balanceVisibility: 'public',
        viewerRole: null,
        viewerClubId: null,
        targetClubId: 'club-1',
        isOccupied: true,
      }),
    ).toBe(true);

    // Clube vago elegível mantém orçamento visível mesmo em club_and_admins
    expect(
      canViewerSeeOnboardingClubBudget({
        balanceVisibility: 'club_and_admins',
        viewerRole: null,
        viewerClubId: null,
        targetClubId: 'club-1',
        isOccupied: false,
      }),
    ).toBe(true);

    // Clube ocupado sob club_and_admins: OWNER e ADMIN enxergam
    expect(
      canViewerSeeOnboardingClubBudget({
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.OWNER,
        viewerClubId: null,
        targetClubId: 'club-1',
        isOccupied: true,
      }),
    ).toBe(true);
    expect(
      canViewerSeeOnboardingClubBudget({
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.ADMIN,
        viewerClubId: null,
        targetClubId: 'club-1',
        isOccupied: true,
      }),
    ).toBe(true);

    // Próprio técnico enxerga seu clube
    expect(
      canViewerSeeOnboardingClubBudget({
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
        targetClubId: 'club-1',
        isOccupied: true,
      }),
    ).toBe(true);

    // Rival, comissário e visitante não enxergam clube ocupado de terceiros
    expect(
      canViewerSeeOnboardingClubBudget({
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-2',
        targetClubId: 'club-1',
        isOccupied: true,
      }),
    ).toBe(false);
    expect(
      canViewerSeeOnboardingClubBudget({
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.COMMISSIONER,
        viewerClubId: null,
        targetClubId: 'club-1',
        isOccupied: true,
      }),
    ).toBe(false);
    expect(
      canViewerSeeOnboardingClubBudget({
        balanceVisibility: 'club_and_admins',
        viewerRole: null,
        viewerClubId: null,
        targetClubId: 'club-1',
        isOccupied: true,
      }),
    ).toBe(false);
  });

  it('FIN-AUT-01: resolveSeasonBalanceVisibility normaliza fallback seguro para public', () => {
    expect(resolveSeasonBalanceVisibility(null)).toBe('public');
    expect(resolveSeasonBalanceVisibility({ financesConfig: {} })).toBe(
      'public',
    );
    expect(
      resolveSeasonBalanceVisibility({
        financesConfig: { balanceVisibility: 'club_and_admins' },
      }),
    ).toBe('club_and_admins');
  });
});
