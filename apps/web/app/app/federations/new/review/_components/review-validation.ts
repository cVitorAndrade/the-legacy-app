import { WIZARD_ROUTES } from "../../_shared/wizard-steps";
import type { FederationClub } from "../../setup/_components/draft-setup-types";
import type { Player as TablePlayer } from "../../setup/_components/player-selection-table/columns";
import {
  validateDraftSetup,
  type DraftSetupValidationSummary,
} from "../../setup/_components/draft-setup-validation";
import {
  validateCompetitions,
  type CompetitionsValidationSummary,
} from "../../competitions/_components/competition-validation";
import {
  validateFinancesConfig,
  type FinancesValidationSummary,
} from "../../finances/_components/finances-validation";
import {
  validateOperationsConfig,
  type OperationsValidationSummary,
} from "../../market/_components/operations-validation";
import { computeDraftSnapshotFingerprint } from "../../draft/_components/draft-engine";
import {
  resolveEffectiveOpeningBidMode,
  validateDraftConfig,
  type DraftValidationSummary,
} from "../../draft/_components/draft-validation";
import type { DraftSimulationResult } from "../../draft/_components/draft-types";
import {
  MAX_CONNECTION_TYPE_LENGTH,
  MAX_FEDERATION_DESCRIPTION_LENGTH,
  MAX_FEDERATION_NAME_LENGTH,
  MAX_FEDERATION_SLUG_LENGTH,
  MAX_PATCH_LABEL_LENGTH,
  MAX_SEASON_NAME_LENGTH,
  MIN_FEDERATION_NAME_LENGTH,
  MIN_FEDERATION_SLUG_LENGTH,
  MIN_SEASON_NAME_LENGTH,
  SLUG_PATTERN,
  buildDraftFinancesContext,
  buildDraftSetupContext,
  buildFinancesContexts,
  buildOperationsContexts,
  type ReviewHydratedSnapshot,
  type ReviewIdentityConfig,
  type ReviewSectionId,
} from "./review-types";

export type ReviewChecklistSeverity = "error" | "warning" | "info" | "success";

export interface ReviewChecklistAction {
  key: string;
  label: string;
  href?: string;
  targetSection?: ReviewSectionId;
}

export interface ReviewChecklistItem {
  id: string;
  severity: ReviewChecklistSeverity;
  stepId: number;
  title: string;
  description: string;
  actions?: ReviewChecklistAction[];
}

export interface StepAuditStatus {
  stepId: 1 | 2 | 3 | 4 | 5 | 6;
  shortLabel: string;
  label: string;
  href: string;
  savedInSession: boolean;
  errorCount: number;
  warningCount: number;
  status: "ok" | "warning" | "error";
}

export interface ReviewAuditSummary {
  step1Validation: DraftSetupValidationSummary;
  step2Validation: CompetitionsValidationSummary;
  step3Validation: FinancesValidationSummary;
  step4Validation: OperationsValidationSummary;
  step5Validation: DraftValidationSummary;
  stepStatuses: StepAuditStatus[];
  items: ReviewChecklistItem[];
  allBlockingCount: number;
  allWarningCount: number;
  stepsPassedCount: number;
  canDeploy: boolean;
  readinessPct: number;
  step5FingerprintMatches: boolean;
}

function resolveStepStatus(
  errorCount: number,
  warningCount: number,
): StepAuditStatus["status"] {
  if (errorCount > 0) return "error";
  if (warningCount > 0) return "warning";
  return "ok";
}

export function validateReviewAudit(params: {
  snapshot: ReviewHydratedSnapshot;
  identity: ReviewIdentityConfig;
  allPlayers: TablePlayer[];
  catalogClubs?: readonly FederationClub[];
  simulation: DraftSimulationResult | null;
}): ReviewAuditSummary {
  const { snapshot, identity, allPlayers, catalogClubs, simulation } = params;

  // 1. Re-executa os 5 validadores puros dos passos anteriores com acoplamentos cruzados reais (T04-01, DRF-FIN-01)
  const step1Validation = validateDraftSetup(snapshot.step1, allPlayers);
  const step2Validation = validateCompetitions(
    snapshot.step2.leagues,
    snapshot.step2.cups,
    {
      timezone: snapshot.step2.timezone,
      step1ClubIds: snapshot.step1.selectedClubIds,
    },
  );

  const { divisions, cups, clubs } = buildFinancesContexts(
    snapshot.step1,
    snapshot.step2,
    catalogClubs,
  );
  const selectedPlayerSet = new Set(snapshot.step1.selectedPlayerIds);
  const selectedPoolPlayers = allPlayers.filter((player) =>
    selectedPlayerSet.has(player.id),
  );
  const poolOveralls = selectedPoolPlayers.map((player) => player.overall);

  const step3Validation = validateFinancesConfig({
    config: snapshot.step3,
    divisions,
    clubs,
    cups,
    loansEnabled: snapshot.step4.loansEnabled,
    poolOveralls,
    squadSize: step1Validation.totalPlayersPerClub,
    operationsContext: {
      resultDetailLevel: snapshot.step4.resultDetailLevel,
      playerRatingsMode: snapshot.step4.playerRatingsMode,
    },
    openingAuctionContext: {
      draftMode: snapshot.step5.draftMode,
      openingBidMode: resolveEffectiveOpeningBidMode(snapshot.step5),
      fixedOpeningBid: snapshot.step5.fixedOpeningBid,
      openingBidOvrPercent: snapshot.step5.openingBidOvrPercent,
      positionCounts: snapshot.step1.positionCounts,
      overallRules: snapshot.step1.overallRules,
      preAllocatedPlayers: snapshot.step1.preAllocatedPlayers,
      poolPlayers: selectedPoolPlayers,
    },
  });

  const { competitions, finances } = buildOperationsContexts(
    snapshot.step2,
    snapshot.step3,
  );
  const step4Validation = validateOperationsConfig({
    config: snapshot.step4,
    competitions,
    finances,
  });

  const draftSetupContext = buildDraftSetupContext(
    snapshot,
    allPlayers,
    catalogClubs,
  );
  const currentDraftFingerprint = computeDraftSnapshotFingerprint(
    draftSetupContext,
    snapshot.step5,
  );
  const step5FingerprintMatches =
    !snapshot.step5IsDrawLocked ||
    (snapshot.step5LockedFingerprint !== null &&
      snapshot.step5LockedFingerprint === currentDraftFingerprint);

  const effectiveIsDrawLocked =
    snapshot.step5IsDrawLocked && step5FingerprintMatches;

  const step5Validation = validateDraftConfig({
    config: snapshot.step5,
    setup: draftSetupContext,
    simulation,
    isDrawLocked: effectiveIsDrawLocked,
    finances: buildDraftFinancesContext(snapshot.step3),
  });

  // 2. Validações do Passo 06 (Identidade, Publicação e Confirmações)
  const items: ReviewChecklistItem[] = [];
  let step6Errors = 0;
  let step6Warnings = 0;

  const trimmedName = identity.federationName.trim();
  if (trimmedName.length < MIN_FEDERATION_NAME_LENGTH) {
    step6Errors += 1;
    items.push({
      id: "review-name-missing",
      severity: "error",
      stepId: 6,
      title: "Nome da Federação Obrigatório",
      description: `Informe um nome com pelo menos ${MIN_FEDERATION_NAME_LENGTH} caracteres para identificar sua comunidade no catálogo.`,
      actions: [
        {
          key: "edit-name",
          label: "Preencher Identidade",
          targetSection: "step6-identity",
        },
      ],
    });
  } else if (trimmedName.length > MAX_FEDERATION_NAME_LENGTH) {
    step6Errors += 1;
    items.push({
      id: "review-name-too-long",
      severity: "error",
      stepId: 6,
      title: "Nome Muito Longo",
      description: `O nome da federação deve ter no máximo ${MAX_FEDERATION_NAME_LENGTH} caracteres.`,
      actions: [
        {
          key: "trim-name",
          label: "Ajustar Nome",
          targetSection: "step6-identity",
        },
      ],
    });
  }

  const trimmedSlug = identity.slug.trim();
  if (
    trimmedSlug.length < MIN_FEDERATION_SLUG_LENGTH ||
    trimmedSlug.length > MAX_FEDERATION_SLUG_LENGTH ||
    !SLUG_PATTERN.test(trimmedSlug)
  ) {
    step6Errors += 1;
    items.push({
      id: "review-slug-invalid",
      severity: "error",
      stepId: 6,
      title: "Slug da URL Inválido",
      description: `Use entre ${MIN_FEDERATION_SLUG_LENGTH} e ${MAX_FEDERATION_SLUG_LENGTH} caracteres com letras minúsculas, números e hífens (ex.: liga-legacy-pes6).`,
      actions: [
        {
          key: "edit-slug",
          label: "Corrigir Slug",
          targetSection: "step6-identity",
        },
      ],
    });
  }

  const trimmedSeason = identity.seasonName.trim();
  if (
    trimmedSeason.length < MIN_SEASON_NAME_LENGTH ||
    trimmedSeason.length > MAX_SEASON_NAME_LENGTH
  ) {
    step6Errors += 1;
    items.push({
      id: "review-season-invalid",
      severity: "error",
      stepId: 6,
      title: "Nome da Temporada Inválido",
      description: `Informe o rótulo da temporada inicial (entre ${MIN_SEASON_NAME_LENGTH} e ${MAX_SEASON_NAME_LENGTH} caracteres).`,
      actions: [
        {
          key: "edit-season",
          label: "Ajustar Temporada",
          targetSection: "step6-identity",
        },
      ],
    });
  }

  if (identity.patchLabel.trim().length > MAX_PATCH_LABEL_LENGTH) {
    step6Errors += 1;
    items.push({
      id: "review-patch-label-too-long",
      severity: "error",
      stepId: 6,
      title: "Rótulo do Patch Muito Longo",
      description: `Mantenha o nome do patch/Option File em até ${MAX_PATCH_LABEL_LENGTH} caracteres.`,
      actions: [
        {
          key: "edit-patch-label",
          label: "Ajustar Patch",
          targetSection: "step6-identity",
        },
      ],
    });
  }

  if (identity.connectionType.trim().length > MAX_CONNECTION_TYPE_LENGTH) {
    step6Errors += 1;
    items.push({
      id: "review-connection-type-too-long",
      severity: "error",
      stepId: 6,
      title: "Plataforma / Servidor Muito Longo",
      description: `Informe até ${MAX_CONNECTION_TYPE_LENGTH} caracteres para a plataforma ou servidor da comunidade.`,
      actions: [
        {
          key: "edit-connection-type",
          label: "Ajustar Servidor",
          targetSection: "step6-identity",
        },
      ],
    });
  }

  if (identity.description.length > MAX_FEDERATION_DESCRIPTION_LENGTH) {
    step6Errors += 1;
    items.push({
      id: "review-description-too-long",
      severity: "error",
      stepId: 6,
      title: "Descrição Excede o Limite",
      description: `Mantenha a descrição da federação em até ${MAX_FEDERATION_DESCRIPTION_LENGTH} caracteres.`,
      actions: [
        {
          key: "edit-description",
          label: "Revisar Descrição",
          targetSection: "step6-identity",
        },
      ],
    });
  } else if (
    identity.visibility !== "private" &&
    identity.description.trim().length === 0
  ) {
    items.push({
      id: "review-description-tip",
      severity: "info",
      stepId: 6,
      title: "Descrição Pública Recomendada",
      description:
        "Como a federação ficará visível no catálogo, adicionar uma descrição ajuda técnicos a entenderem regras, ritmo e patch utilizado.",
      actions: [
        {
          key: "add-description",
          label: "Adicionar Descrição",
          targetSection: "step6-identity",
        },
      ],
    });
  }

  if (!identity.confirmRulesReviewed || !identity.confirmLedgerImmutability) {
    step6Errors += 1;
    items.push({
      id: "review-signoff-required",
      severity: "error",
      stepId: 6,
      title: "Confirmação Final Pendente",
      description:
        "Marque os dois termos de revisão e imutabilidade do ledger antes de executar o deploy da federação.",
      actions: [
        {
          key: "go-signoff",
          label: "Ir para Confirmação",
          targetSection: "step6-signoff",
        },
      ],
    });
  }

  // 3. Bloqueantes e avisos vindos dos Passos 01–05
  if (!step1Validation.isValid) {
    items.push({
      id: "upstream-step1-errors",
      severity: "error",
      stepId: 1,
      title: `Passo 01 com ${step1Validation.blockingErrorsCount} ${step1Validation.blockingErrorsCount === 1 ? "bloqueante" : "bloqueantes"}`,
      description:
        "Há pendências no setup de base, clubes selecionados, faixas de Overall ou pool de jogadores.",
      actions: [
        {
          key: "fix-step1",
          label: "Corrigir Passo 01",
          href: WIZARD_ROUTES.setup,
        },
      ],
    });
  } else if (step1Validation.warningsCount > 0) {
    items.push({
      id: "upstream-step1-warnings",
      severity: "warning",
      stepId: 1,
      title: `Passo 01 com ${step1Validation.warningsCount} ${step1Validation.warningsCount === 1 ? "aviso" : "avisos"}`,
      description:
        "Revise alertas de margem de sobra do pool ou cobertura de faixas de Overall no setup inicial.",
      actions: [
        {
          key: "review-step1-warn",
          label: "Revisar Passo 01",
          href: WIZARD_ROUTES.setup,
        },
      ],
    });
  }

  if (!step2Validation.isValid) {
    items.push({
      id: "upstream-step2-errors",
      severity: "error",
      stepId: 2,
      title: `Passo 02 com ${step2Validation.errorCount} ${step2Validation.errorCount === 1 ? "bloqueante" : "bloqueantes"}`,
      description:
        "Existem erros críticos na estrutura de divisões, zonas ou regras de classificação das copas.",
      actions: [
        {
          key: "fix-step2",
          label: "Corrigir Passo 02",
          href: WIZARD_ROUTES.competitions,
        },
      ],
    });
  } else if (step2Validation.warningCount > 0) {
    items.push({
      id: "upstream-step2-warnings",
      severity: "warning",
      stepId: 2,
      title: `Passo 02 com ${step2Validation.warningCount} ${step2Validation.warningCount === 1 ? "aviso" : "avisos"}`,
      description:
        "Há alertas opcionais em formatos de copa, vagas em aberto ou pirâmide de acesso/rebaixamento.",
      actions: [
        {
          key: "review-step2-warn",
          label: "Revisar Passo 02",
          href: WIZARD_ROUTES.competitions,
        },
      ],
    });
  }

  if (!step3Validation.isValid) {
    items.push({
      id: "upstream-step3-errors",
      severity: "error",
      stepId: 3,
      title: `Passo 03 com ${step3Validation.errorCount} ${step3Validation.errorCount === 1 ? "bloqueante" : "bloqueantes"}`,
      description:
        "Revise faixas de salário, premiações, viabilidade do Leilão de Abertura ou limites financeiros que impedem a publicação.",
      actions: [
        {
          key: "fix-step3",
          label: "Corrigir Passo 03",
          href: WIZARD_ROUTES.finances,
        },
      ],
    });
  } else if (step3Validation.warningCount > 0) {
    items.push({
      id: "upstream-step3-warnings",
      severity: "warning",
      stepId: 3,
      title: `Passo 03 com ${step3Validation.warningCount} ${step3Validation.warningCount === 1 ? "aviso" : "avisos"}`,
      description:
        "Existem alertas de sustentabilidade financeira, cobertura de faixas salariais ou proporção de prêmios.",
      actions: [
        {
          key: "review-step3-warn",
          label: "Revisar Passo 03",
          href: WIZARD_ROUTES.finances,
        },
      ],
    });
  }

  if (!step4Validation.isValid) {
    items.push({
      id: "upstream-step4-errors",
      severity: "error",
      stepId: 4,
      title: `Passo 04 com ${step4Validation.errorCount} ${step4Validation.errorCount === 1 ? "bloqueante" : "bloqueantes"}`,
      description:
        "Há conflitos nas regras de operação, disciplina, prêmios individuais ou janelas de transferências.",
      actions: [
        {
          key: "fix-step4",
          label: "Corrigir Passo 04",
          href: WIZARD_ROUTES.market,
        },
      ],
    });
  } else if (step4Validation.warningCount > 0) {
    items.push({
      id: "upstream-step4-warnings",
      severity: "warning",
      stepId: 4,
      title: `Passo 04 com ${step4Validation.warningCount} ${step4Validation.warningCount === 1 ? "aviso" : "avisos"}`,
      description:
        "Verifique avisos sobre detalhamento de súmula, janelas de transferências ou prazos de rodada.",
      actions: [
        {
          key: "review-step4-warn",
          label: "Revisar Passo 04",
          href: WIZARD_ROUTES.market,
        },
      ],
    });
  }

  if (!step5Validation.isValid) {
    items.push({
      id: "upstream-step5-errors",
      severity: "error",
      stepId: 5,
      title: `Passo 05 com ${step5Validation.errorCount} ${step5Validation.errorCount === 1 ? "bloqueante" : "bloqueantes"}`,
      description:
        "O sorteio do draft possui inconsistências bloqueantes, inviabilidade financeira ou falhas de regras.",
      actions: [
        {
          key: "fix-step5",
          label: "Corrigir Passo 05",
          href: WIZARD_ROUTES.draft,
        },
      ],
    });
  } else if (step5Validation.warningCount > 0) {
    items.push({
      id: "upstream-step5-warnings",
      severity: "warning",
      stepId: 5,
      title: `Passo 05 com ${step5Validation.warningCount} ${step5Validation.warningCount === 1 ? "aviso" : "avisos"}`,
      description:
        "Existem recomendações no sorteio (como meta de equilíbrio de OVR ou destino de excedentes).",
      actions: [
        {
          key: "review-step5-warn",
          label: "Revisar Passo 05",
          href: WIZARD_ROUTES.draft,
        },
      ],
    });
  }

  // 4. Auditorias cruzadas entre passos
  if (
    step1Validation.clubsCount > 0 &&
    step2Validation.totalClubs > 0 &&
    step1Validation.clubsCount !== step2Validation.totalClubs
  ) {
    step6Errors += 1;
    items.push({
      id: "cross-clubs-vs-divisions",
      severity: "error",
      stepId: 6,
      title: "Clubes do Passo 01 Divergem das Vagas das Ligas",
      description: `Você selecionou ${step1Validation.clubsCount} clube(s) no Passo 01, enquanto as ligas do Passo 02 somam ${step2Validation.totalClubs} vagas. Ajuste para que os dois números coincidam exatamente antes de publicar.`,
      actions: [
        {
          key: "cross-edit-step1",
          label: "Ajustar Clubes",
          href: WIZARD_ROUTES.setup,
        },
        {
          key: "cross-edit-step2",
          label: "Ajustar Divisões",
          href: WIZARD_ROUTES.competitions,
        },
      ],
    });
  }

  const isPreDeployAutoDraft =
    snapshot.step5.draftMode === "balanced_auto" &&
    snapshot.step5.executionTiming === "pre_deploy";

  // Regra: FED-CAD-01, A11-01 — `active_season` bloqueado se draft pós-deploy/interativo ou `club_draw`
  if (identity.launchMode === "active_season" && !isPreDeployAutoDraft) {
    step6Errors += 1;
    items.push({
      id: "cross-active-season-post-deploy-draft",
      severity: "error",
      stepId: 6,
      title: "Temporada Ativa Incompatível com Draft Pós-Deploy",
      description:
        "O lançamento em 'Temporada Ativa' exige elencos já definidos (Sorteio Automático pré-deploy). Altere o lançamento para 'Inscrições Abertas' ou ajuste o Passo 05.",
      actions: [
        {
          key: "adjust-launch-for-draft",
          label: "Mudar p/ Inscrições Abertas",
          targetSection: "step6-publication",
        },
        {
          key: "adjust-draft-step5",
          label: "Revisar Passo 05",
          href: WIZARD_ROUTES.draft,
        },
      ],
    });
  }

  if (
    identity.launchMode === "active_season" &&
    identity.clubAssignment.mode === "club_draw"
  ) {
    step6Errors += 1;
    items.push({
      id: "cross-active-season-club-draw",
      severity: "error",
      stepId: 6,
      title: "Temporada Ativa Bloqueada com Sorteio de Clubes",
      description:
        "O modo 'Sorteio de Clubes' exige que os técnicos entrem no Lobby antes de sortear os times. Altere o lançamento para 'Inscrições Abertas' ou escolha outro modo de vínculo.",
      actions: [
        {
          key: "adjust-launch-for-club-draw",
          label: "Ajustar Estado Inicial",
          targetSection: "step6-publication",
        },
        {
          key: "adjust-club-assignment-mode",
          label: "Alterar Vínculo",
          targetSection: "step6-club-assignment",
        },
      ],
    });
  }

  if (snapshot.step5IsDrawLocked && !step5FingerprintMatches) {
    step6Warnings += 1;
    items.push({
      id: "cross-draw-lock-stale",
      severity: "warning",
      stepId: 6,
      title: "Trava do Sorteio Desatualizada",
      description:
        "A base do Passo 01 ou as divisões foram alteradas após travar o sorteio. Revalide os elencos no Passo 05 antes de publicar.",
      actions: [
        {
          key: "relock-step5",
          label: "Revalidar Sorteio",
          href: WIZARD_ROUTES.draft,
        },
      ],
    });
  }

  if (
    identity.clubAssignment.mode === "self_pick" &&
    isPreDeployAutoDraft &&
    !identity.clubAssignment.hidePreDrawnRoster
  ) {
    step6Warnings += 1;
    items.push({
      id: "cross-self-pick-exposed-roster",
      severity: "warning",
      stepId: 6,
      title: "Escolha Livre com Elencos Pré-Sorteados Visíveis",
      description:
        "Exibir os elencos sorteados do Passo 05 na tela de Escolha Livre pode gerar corrida pelo time mais forte. Ative 'Escolha às cegas' ou mude para 'Sorteio de Clubes'.",
      actions: [
        {
          key: "review-club-assignment-blind",
          label: "Ajustar Vínculo de Clubes",
          targetSection: "step6-club-assignment",
        },
      ],
    });
  }

  if (!isPreDeployAutoDraft) {
    items.push({
      id: "cross-live-draft-club-binding",
      severity: "info",
      stepId: 6,
      title: "Vínculo de Clube Obrigatório Antes do Draft",
      description:
        "Como o draft de jogadores ocorrerá pós-deploy, cada técnico precisará assumir ou receber um clube no Lobby de Vínculo antes da abertura da sala de draft.",
      actions: [
        {
          key: "inspect-club-assignment",
          label: "Revisar Vínculo",
          targetSection: "step6-club-assignment",
        },
      ],
    });
  }

  const unsavedSteps = (
    [
      { id: 1, saved: snapshot.persistedSteps.step1 },
      { id: 2, saved: snapshot.persistedSteps.step2 },
      { id: 3, saved: snapshot.persistedSteps.step3 },
      { id: 4, saved: snapshot.persistedSteps.step4 },
      { id: 5, saved: snapshot.persistedSteps.step5 },
    ] as const
  )
    .filter((entry) => !entry.saved)
    .map((entry) => `0${entry.id}`);

  if (unsavedSteps.length > 0) {
    items.push({
      id: "review-default-presets-info",
      severity: "info",
      stepId: 6,
      title: "Passos Usando Presets Padrão",
      description: `Os passos ${unsavedSteps.join(", ")} ainda não foram salvos explicitamente nesta sessão e estão usando configurações padrão validadas da plataforma.`,
      actions: [
        {
          key: "inspect-dossier",
          label: "Revisar Dossiê",
          targetSection: "step6-dossier",
        },
      ],
    });
  }

  const stepStatuses: StepAuditStatus[] = [
    {
      stepId: 1,
      shortLabel: "Base & OPT",
      label: "Setup de Base & Regras",
      href: WIZARD_ROUTES.setup,
      savedInSession: snapshot.persistedSteps.step1,
      errorCount: step1Validation.blockingErrorsCount,
      warningCount: step1Validation.warningsCount,
      status: resolveStepStatus(
        step1Validation.blockingErrorsCount,
        step1Validation.warningsCount,
      ),
    },
    {
      stepId: 2,
      shortLabel: "Competições",
      label: "Competições & Formatos",
      href: WIZARD_ROUTES.competitions,
      savedInSession: snapshot.persistedSteps.step2,
      errorCount: step2Validation.errorCount,
      warningCount: step2Validation.warningCount,
      status: resolveStepStatus(
        step2Validation.errorCount,
        step2Validation.warningCount,
      ),
    },
    {
      stepId: 3,
      shortLabel: "Finanças",
      label: "Orçamento & Premiações",
      href: WIZARD_ROUTES.finances,
      savedInSession: snapshot.persistedSteps.step3,
      errorCount: step3Validation.errorCount,
      warningCount: step3Validation.warningCount,
      status: resolveStepStatus(
        step3Validation.errorCount,
        step3Validation.warningCount,
      ),
    },
    {
      stepId: 4,
      shortLabel: "Mercado",
      label: "Operação & Mercado",
      href: WIZARD_ROUTES.market,
      savedInSession: snapshot.persistedSteps.step4,
      errorCount: step4Validation.errorCount,
      warningCount: step4Validation.warningCount,
      status: resolveStepStatus(
        step4Validation.errorCount,
        step4Validation.warningCount,
      ),
    },
    {
      stepId: 5,
      shortLabel: "Draft",
      label: "Sorteio do Draft",
      href: WIZARD_ROUTES.draft,
      savedInSession: snapshot.persistedSteps.step5,
      errorCount: step5Validation.errorCount,
      warningCount: step5Validation.warningCount,
      status: resolveStepStatus(
        step5Validation.errorCount,
        step5Validation.warningCount,
      ),
    },
    {
      stepId: 6,
      shortLabel: "Revisão",
      label: "Revisão & Deploy",
      href: WIZARD_ROUTES.review,
      savedInSession: true,
      errorCount: step6Errors,
      warningCount: step6Warnings,
      status: resolveStepStatus(step6Errors, step6Warnings),
    },
  ];

  const allBlockingCount = stepStatuses.reduce(
    (sum, item) => sum + item.errorCount,
    0,
  );
  const allWarningCount = stepStatuses.reduce(
    (sum, item) => sum + item.warningCount,
    0,
  );
  const stepsPassedCount = stepStatuses.filter(
    (item) => item.errorCount === 0,
  ).length;
  const canDeploy = allBlockingCount === 0;
  const readinessPct = Math.round((stepsPassedCount / stepStatuses.length) * 100);

  if (canDeploy) {
    items.unshift({
      id: "review-ready-to-deploy",
      severity: "success",
      stepId: 6,
      title: "Federação Pronta para Deploy",
      description:
        allWarningCount > 0
          ? `Todos os 6 passos passaram nas checagens críticas. Revise os ${allWarningCount} aviso(s) opcionais se desejar antes de publicar.`
          : "Todos os 6 passos, regras do draft, economia e identidade estão 100% validados para publicação imediata.",
    });
  }

  return {
    step1Validation,
    step2Validation,
    step3Validation,
    step4Validation,
    step5Validation,
    stepStatuses,
    items,
    allBlockingCount,
    allWarningCount,
    stepsPassedCount,
    canDeploy,
    readinessPct,
    step5FingerprintMatches,
  };
}
