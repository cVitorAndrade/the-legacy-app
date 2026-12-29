import { FEDERATIONS_MOCK_DATA } from "../_components/federation-mock-data";
import { getCatalogOnboardingScenarioById } from "../[federationId]/onboarding/_components/onboarding-mock-data";
import {
  loadDeployedWizardScenario,
  loadStoredOnboardingPatch,
} from "./federation-invites-store";
import {
  ACTIVE_FEDERATION_STORAGE_KEY,
  USER_MEMBERSHIPS_UPDATED_EVENT,
  buildMembershipFromScenarioAndPatch,
  type UserFederationMembership,
} from "./user-memberships";

const STATUS_PRIORITY: Record<UserFederationMembership["status"], number> = {
  bound: 0,
  staff: 1,
  spectator: 2,
  pending_request: 3,
  waitlist: 4,
  unassigned: 5,
};

export function loadAllUserMembershipsClient(): UserFederationMembership[] {
  const memberships: UserFederationMembership[] = [];
  const seenIds = new Set<string>();

  // 1. Federação recém-provisionada localmente no Passo 06 do Wizard (sempre no topo se existir)
  const deployed = loadDeployedWizardScenario();
  if (deployed) {
    const rawPatch = loadStoredOnboardingPatch(deployed.federationId);
    const membership = buildMembershipFromScenarioAndPatch({
      scenario: deployed.scenario,
      patch: rawPatch,
      isDeployedFromWizard: true,
    });
    if (membership) {
      memberships.push(membership);
      seenIds.add(deployed.federationId);
    }
  }

  // 2. Todas as federações do catálogo onde o usuário possui vínculo, papel de staff, pedido ou fila
  for (const federation of FEDERATIONS_MOCK_DATA) {
    if (seenIds.has(federation.id)) continue;
    const scenario = getCatalogOnboardingScenarioById(federation.id);
    if (!scenario) continue;

    const rawPatch = loadStoredOnboardingPatch(federation.id);
    const membership = buildMembershipFromScenarioAndPatch({
      scenario,
      patch: rawPatch,
      isDeployedFromWizard: false,
    });

    if (membership) {
      memberships.push(membership);
      seenIds.add(federation.id);
    }
  }

  return memberships.sort((a, b) => {
    if (a.isDeployedFromWizard !== b.isDeployedFromWizard) {
      return a.isDeployedFromWizard ? -1 : 1;
    }
    const statusDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
    if (statusDiff !== 0) return statusDiff;
    return a.federationName.localeCompare(b.federationName, "pt-BR");
  });
}

export function loadActiveFederationId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_FEDERATION_STORAGE_KEY);
    return raw && raw.trim().length > 0 ? raw.trim() : null;
  } catch {
    return null;
  }
}

export function saveActiveFederationId(federationId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!federationId) {
      window.sessionStorage.removeItem(ACTIVE_FEDERATION_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(
        ACTIVE_FEDERATION_STORAGE_KEY,
        federationId,
      );
    }
  } catch {
    // Ignora falha de quota em storage privado
  }
}

export function notifyUserMembershipsChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(USER_MEMBERSHIPS_UPDATED_EVENT));
}
