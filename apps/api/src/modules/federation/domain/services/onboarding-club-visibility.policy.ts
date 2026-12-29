import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';

export type OnboardingBalanceVisibility = 'public' | 'club_and_admins';

export interface CanViewerSeeOnboardingClubBudgetInput {
  balanceVisibility: OnboardingBalanceVisibility;
  viewerRole: FederationMemberRole | null;
  viewerClubId: string | null;
  targetClubId: string;
  isOccupied: boolean;
}

/**
 * Regra: FIN-AUT-01, PLT-TEN-01 (A12-09) — controla visibilidade de orçamento/saldo vivo
 * nos fluxos de onboarding e convites:
 * - Em `public`, todos os clubes exibem saldo.
 * - Em `club_and_admins`, clubes vagos elegíveis para escolha/convite mantêm saldo visível,
 *   enquanto clubes ocupados só exibem saldo para OWNER, ADMIN ou o técnico do próprio clube
 *   (ocultando de MEMBER de outros clubes, COMMISSIONER e visitantes não-membros).
 */
export function canViewerSeeOnboardingClubBudget(
  input: CanViewerSeeOnboardingClubBudgetInput,
): boolean {
  if (input.balanceVisibility === 'public') {
    return true;
  }

  if (!input.isOccupied) {
    return true;
  }

  if (
    input.viewerRole === FederationMemberRole.OWNER ||
    input.viewerRole === FederationMemberRole.ADMIN
  ) {
    return true;
  }

  return (
    input.viewerClubId !== null && input.viewerClubId === input.targetClubId
  );
}

export function resolveSeasonBalanceVisibility(
  season: { financesConfig?: Record<string, unknown> } | null,
): OnboardingBalanceVisibility {
  return season?.financesConfig?.['balanceVisibility'] === 'club_and_admins'
    ? 'club_and_admins'
    : 'public';
}
