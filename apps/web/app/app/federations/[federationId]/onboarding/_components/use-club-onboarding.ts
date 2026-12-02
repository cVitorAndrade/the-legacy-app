"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import z from "zod";
import {
  CLUB_ONBOARDING_STORAGE_PREFIX,
  DEFAULT_CLUB_DRAW_SEED,
  assignClubByAdmin,
  deriveNextClubDrawSeed,
  evaluateClubEligibility,
  joinWaitlistQueue,
  leaveWaitlistQueue,
  simulateClubDraw,
  tryClaimClub,
  validatePreferenceRequest,
  type ClubAssignmentMode,
  type ClubAssignmentPolicy,
  type ClubBindingAuditEntry,
  type ClubDrawParticipant,
  type ClubDrawSimulationResult,
  type ClubPreferenceRequest,
  type OnboardingClub,
  type WaitlistEntry,
} from "../../../_shared/club-assignment";
import { WIZARD_STORAGE_KEYS } from "../../../new/_shared/wizard-steps";
import type { FederationDeployManifest } from "../../../new/review/_components/review-types";
import { notifyUserMembershipsChanged } from "../../../_shared/user-memberships-store";
import {
  buildOnboardingScenarioFromDeployManifest,
  type FederationOnboardingScenario,
} from "./onboarding-mock-data";

export type OnboardingPerspective = "member" | "admin";

export type BindingOrigin =
  | "self_pick"
  | "admin_assign"
  | "club_draw"
  | "club_invite"
  | null;

export type GrantedStaffRole = "admin" | "commissioner" | null;

interface ClubOnboardingState {
  isHydrated: boolean;
  scenario: FederationOnboardingScenario | null;
  perspective: OnboardingPerspective;
  isNewcomerPreview: boolean;
  policy: ClubAssignmentPolicy;
  clubs: OnboardingClub[];
  currentMemberClubId: string | null;
  bindingOrigin: BindingOrigin;
  enteredWithoutClub: boolean;
  grantedStaffRole: GrantedStaffRole;
  preferenceRequests: ClubPreferenceRequest[];
  waitlist: WaitlistEntry[];
  drawSeed: string;
  drawRerollCount: number;
  drawParticipants: ClubDrawParticipant[];
  isDrawLocked: boolean;
  lockedDrawResult: ClubDrawSimulationResult | null;
  auditLog: ClubBindingAuditEntry[];
  pendingClaimClubId: string | null;
  feedbackMessage: {
    tone: "success" | "error" | "info";
    text: string;
  } | null;
}

type ClubOnboardingAction =
  | {
      type: "HYDRATE";
      scenario: FederationOnboardingScenario | null;
      persisted?: PersistedOnboardingPatch | null;
    }
  | { type: "SET_PERSPECTIVE"; perspective: OnboardingPerspective }
  | { type: "SET_NEWCOMER_PREVIEW"; isNewcomer: boolean }
  | { type: "SET_PREVIEW_MODE"; mode: ClubAssignmentMode }
  | { type: "OPEN_CLAIM_DIALOG"; clubId: string | null }
  | {
      type: "COMPLETE_CLAIM";
      updatedClubs: OnboardingClub[];
      clubId: string;
      auditEntry: ClubBindingAuditEntry;
    }
  | {
      type: "SUBMIT_PREFERENCES";
      request: ClubPreferenceRequest;
      auditEntry: ClubBindingAuditEntry;
    }
  | {
      type: "CANCEL_PREFERENCES";
      requestId: string;
      auditEntry: ClubBindingAuditEntry;
    }
  | {
      type: "ADMIN_ASSIGN_CLUB";
      updatedClubs: OnboardingClub[];
      targetMemberId: string;
      assignedClubId: string;
      requestId?: string;
      auditEntry: ClubBindingAuditEntry;
      resolvedAtIso: string;
    }
  | {
      type: "ADMIN_REJECT_REQUEST";
      requestId: string;
      resolvedAtIso: string;
    }
  | {
      type: "TOGGLE_DRAW_CHECKIN";
      memberId: string;
      nowIso: string;
    }
  | { type: "SET_DRAW_SEED"; seed: string }
  | { type: "REROLL_DRAW_SEED" }
  | {
      type: "LOCK_CLUB_DRAW";
      updatedClubs: OnboardingClub[];
      drawResult: ClubDrawSimulationResult;
      currentMemberClubId: string | null;
      auditEntry: ClubBindingAuditEntry;
    }
  | {
      type: "JOIN_WAITLIST";
      waitlist: WaitlistEntry[];
      auditEntry: ClubBindingAuditEntry;
    }
  | {
      type: "LEAVE_WAITLIST";
      waitlist: WaitlistEntry[];
      auditEntry: ClubBindingAuditEntry;
    }
  | {
      type: "ENTER_WITHOUT_CLUB";
      auditEntry: ClubBindingAuditEntry;
    }
  | { type: "EXIT_WITHOUT_CLUB" }
  | {
      type: "RELEASE_CURRENT_CLUB";
      updatedClubs: OnboardingClub[];
      auditEntry: ClubBindingAuditEntry;
    }
  | {
      type: "SET_FEEDBACK";
      feedback: ClubOnboardingState["feedbackMessage"];
    };

interface PersistedOnboardingPatch {
  currentMemberClubId: string | null;
  bindingOrigin: BindingOrigin;
  enteredWithoutClub: boolean;
  grantedStaffRole: GrantedStaffRole;
  isDrawLocked: boolean;
  drawSeed: string;
  clubs: OnboardingClub[];
  preferenceRequests: ClubPreferenceRequest[];
  drawParticipants: ClubDrawParticipant[];
  waitlist: WaitlistEntry[];
  auditLog: ClubBindingAuditEntry[];
}

const persistedOnboardingSchema = z.object({
  currentMemberClubId: z.string().nullable(),
  bindingOrigin: z
    .enum(["self_pick", "admin_assign", "club_draw", "club_invite"])
    .nullable()
    .optional(),
  enteredWithoutClub: z.boolean(),
  grantedStaffRole: z.enum(["admin", "commissioner"]).nullable().optional(),
  isDrawLocked: z.boolean(),
  drawSeed: z.string(),
  clubs: z.array(z.custom<OnboardingClub>()),
  preferenceRequests: z.array(z.custom<ClubPreferenceRequest>()),
  drawParticipants: z.array(z.custom<ClubDrawParticipant>()),
  waitlist: z.array(z.custom<WaitlistEntry>()),
  auditLog: z.array(z.custom<ClubBindingAuditEntry>()),
});

const deployedEnvelopeSchema = z.object({
  receipt: z.object({
    federationId: z.string().min(1),
  }),
  manifestSnapshot: z.unknown(),
});

function createInitialState(
  initialScenario: FederationOnboardingScenario | null,
): ClubOnboardingState {
  if (!initialScenario) {
    return {
      isHydrated: false,
      scenario: null,
      perspective: "member",
      isNewcomerPreview: true,
      policy: {
        mode: "self_pick",
        allowPreferenceList: true,
        restrictNewcomersToLowestDivision: false,
        hidePreDrawnRoster: true,
        respectDivisionsOnDraw: true,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: true,
      },
      clubs: [],
      currentMemberClubId: null,
      bindingOrigin: null,
      enteredWithoutClub: false,
      grantedStaffRole: null,
      preferenceRequests: [],
      waitlist: [],
      drawSeed: DEFAULT_CLUB_DRAW_SEED,
      drawRerollCount: 0,
      drawParticipants: [],
      isDrawLocked: false,
      lockedDrawResult: null,
      auditLog: [],
      pendingClaimClubId: null,
      feedbackMessage: null,
    };
  }

  return {
    isHydrated: false,
    scenario: initialScenario,
    perspective: "member",
    isNewcomerPreview: initialScenario.currentUser.isNewcomer,
    policy: initialScenario.policy,
    clubs: initialScenario.clubs,
    currentMemberClubId: initialScenario.initialMemberClubId,
    bindingOrigin: initialScenario.initialBindingOrigin ?? null,
    enteredWithoutClub: initialScenario.initialEnteredWithoutClub,
    grantedStaffRole: null,
    preferenceRequests: initialScenario.preferenceRequests,
    waitlist: initialScenario.waitlist,
    drawSeed: initialScenario.drawSeed,
    drawRerollCount: 0,
    drawParticipants: initialScenario.drawParticipants,
    isDrawLocked: false,
    lockedDrawResult: null,
    auditLog: initialScenario.auditLog,
    pendingClaimClubId: null,
    feedbackMessage: null,
  };
}

function clubOnboardingReducer(
  state: ClubOnboardingState,
  action: ClubOnboardingAction,
): ClubOnboardingState {
  switch (action.type) {
    case "HYDRATE": {
      if (!action.scenario) {
        return {
          ...state,
          isHydrated: true,
          scenario: null,
        };
      }

      const base = createInitialState(action.scenario);
      const persisted = action.persisted;
      return {
        ...base,
        isHydrated: true,
        ...(persisted
          ? {
              currentMemberClubId: persisted.currentMemberClubId,
              bindingOrigin: persisted.bindingOrigin,
              enteredWithoutClub: persisted.enteredWithoutClub,
              grantedStaffRole: persisted.grantedStaffRole,
              isDrawLocked: persisted.isDrawLocked,
              drawSeed: persisted.drawSeed,
              clubs: persisted.clubs,
              preferenceRequests: persisted.preferenceRequests,
              drawParticipants: persisted.drawParticipants,
              waitlist: persisted.waitlist,
              auditLog: persisted.auditLog,
            }
          : {}),
      };
    }

    case "SET_PERSPECTIVE":
      return {
        ...state,
        perspective: action.perspective,
        feedbackMessage: null,
      };

    case "SET_NEWCOMER_PREVIEW":
      return {
        ...state,
        isNewcomerPreview: action.isNewcomer,
        feedbackMessage: null,
      };

    case "SET_PREVIEW_MODE":
      return {
        ...state,
        policy: {
          ...state.policy,
          mode: action.mode,
        },
        pendingClaimClubId: null,
        feedbackMessage: null,
      };

    case "OPEN_CLAIM_DIALOG":
      return {
        ...state,
        pendingClaimClubId: action.clubId,
        feedbackMessage: null,
      };

    case "COMPLETE_CLAIM":
      return {
        ...state,
        clubs: action.updatedClubs,
        currentMemberClubId: action.clubId,
        bindingOrigin: "self_pick",
        enteredWithoutClub: false,
        pendingClaimClubId: null,
        auditLog: [action.auditEntry, ...state.auditLog].slice(0, 20),
        feedbackMessage: {
          tone: "success",
          text: action.auditEntry.summary,
        },
      };

    case "SUBMIT_PREFERENCES": {
      const filtered = state.preferenceRequests.filter(
        (req) =>
          !(
            req.memberId === action.request.memberId &&
            req.status === "pending"
          ),
      );
      return {
        ...state,
        preferenceRequests: [action.request, ...filtered],
        auditLog: [action.auditEntry, ...state.auditLog].slice(0, 20),
        feedbackMessage: {
          tone: "success",
          text: "Pedido de vínculo enviado à comissão organizadora.",
        },
      };
    }

    case "CANCEL_PREFERENCES":
      return {
        ...state,
        preferenceRequests: state.preferenceRequests.map((req) =>
          req.id === action.requestId ? { ...req, status: "cancelled" } : req,
        ),
        auditLog: [action.auditEntry, ...state.auditLog].slice(0, 20),
        feedbackMessage: {
          tone: "info",
          text: "Pedido de vínculo cancelado. Você pode escolher novas preferências.",
        },
      };

    case "ADMIN_ASSIGN_CLUB": {
      const currentUserId = state.scenario?.currentUser.id;
      const isCurrentUser = action.targetMemberId === currentUserId;
      return {
        ...state,
        clubs: action.updatedClubs,
        currentMemberClubId: isCurrentUser
          ? action.assignedClubId
          : state.currentMemberClubId,
        bindingOrigin: isCurrentUser ? "admin_assign" : state.bindingOrigin,
        enteredWithoutClub: isCurrentUser ? false : state.enteredWithoutClub,
        preferenceRequests: state.preferenceRequests.map((req) => {
          if (action.requestId && req.id === action.requestId) {
            return {
              ...req,
              status: "approved",
              assignedClubId: action.assignedClubId,
              resolvedAtIso: action.resolvedAtIso,
              resolvedBy: "Organizador",
            };
          }
          if (
            req.memberId === action.targetMemberId &&
            req.status === "pending"
          ) {
            return {
              ...req,
              status: "approved",
              assignedClubId: action.assignedClubId,
              resolvedAtIso: action.resolvedAtIso,
              resolvedBy: "Organizador",
            };
          }
          return req;
        }),
        waitlist: leaveWaitlistQueue(state.waitlist, action.targetMemberId),
        auditLog: [action.auditEntry, ...state.auditLog].slice(0, 20),
        feedbackMessage: {
          tone: "success",
          text: action.auditEntry.summary,
        },
      };
    }

    case "ADMIN_REJECT_REQUEST":
      return {
        ...state,
        preferenceRequests: state.preferenceRequests.map((req) =>
          req.id === action.requestId
            ? {
                ...req,
                status: "rejected",
                resolvedAtIso: action.resolvedAtIso,
                resolvedBy: "Organizador",
              }
            : req,
        ),
        feedbackMessage: {
          tone: "info",
          text: "Solicitação recusada. O técnico poderá enviar uma nova escolha.",
        },
      };

    case "TOGGLE_DRAW_CHECKIN":
      return {
        ...state,
        drawParticipants: state.drawParticipants.map((participant) =>
          participant.memberId === action.memberId
            ? {
                ...participant,
                checkedIn: !participant.checkedIn,
                checkedInAtIso: !participant.checkedIn ? action.nowIso : null,
              }
            : participant,
        ),
        feedbackMessage: null,
      };

    case "SET_DRAW_SEED":
      return {
        ...state,
        drawSeed: action.seed,
        feedbackMessage: null,
      };

    case "REROLL_DRAW_SEED": {
      const nextIndex = state.drawRerollCount + 1;
      return {
        ...state,
        drawRerollCount: nextIndex,
        drawSeed: deriveNextClubDrawSeed(state.drawSeed, nextIndex),
        feedbackMessage: null,
      };
    }

    case "LOCK_CLUB_DRAW":
      return {
        ...state,
        clubs: action.updatedClubs,
        isDrawLocked: true,
        lockedDrawResult: action.drawResult,
        currentMemberClubId:
          action.currentMemberClubId ?? state.currentMemberClubId,
        bindingOrigin:
          action.currentMemberClubId !== null
            ? "club_draw"
            : state.bindingOrigin,
        enteredWithoutClub:
          action.currentMemberClubId !== null
            ? false
            : state.enteredWithoutClub,
        auditLog: [action.auditEntry, ...state.auditLog].slice(0, 20),
        feedbackMessage: {
          tone: "success",
          text: `Sorteio oficial travado (seed ${action.drawResult.seed}) com ${action.drawResult.pairs.length} vínculos confirmados.`,
        },
      };

    case "JOIN_WAITLIST":
      return {
        ...state,
        waitlist: action.waitlist,
        auditLog: [action.auditEntry, ...state.auditLog].slice(0, 20),
        feedbackMessage: {
          tone: "success",
          text: "Você entrou na fila de espera desta federação.",
        },
      };

    case "LEAVE_WAITLIST":
      return {
        ...state,
        waitlist: action.waitlist,
        auditLog: [action.auditEntry, ...state.auditLog].slice(0, 20),
        feedbackMessage: {
          tone: "info",
          text: "Você saiu da fila de espera.",
        },
      };

    case "ENTER_WITHOUT_CLUB":
      return {
        ...state,
        enteredWithoutClub: true,
        auditLog: [action.auditEntry, ...state.auditLog].slice(0, 20),
        feedbackMessage: {
          tone: "info",
          text: "Acesso sem clube ativado. Você pode navegar pela federação em modo leitura/gestão.",
        },
      };

    case "EXIT_WITHOUT_CLUB":
      return {
        ...state,
        enteredWithoutClub: false,
        feedbackMessage: null,
      };

    case "RELEASE_CURRENT_CLUB":
      return {
        ...state,
        clubs: action.updatedClubs,
        currentMemberClubId: null,
        bindingOrigin: null,
        isDrawLocked: false,
        lockedDrawResult: null,
        auditLog: [action.auditEntry, ...state.auditLog].slice(0, 20),
        feedbackMessage: {
          tone: "info",
          text: "Vínculo liberado na prévia local. Você pode testar outro clube ou dinâmica.",
        },
      };

    case "SET_FEEDBACK":
      return {
        ...state,
        feedbackMessage: action.feedback,
      };
  }
}

export function useClubOnboarding(
  federationId: string,
  initialScenario: FederationOnboardingScenario | null,
) {
  const [state, dispatch] = useReducer(
    clubOnboardingReducer,
    initialScenario,
    createInitialState,
  );
  const hydratedFederationIdRef = useRef<string | null>(null);
  const lastNotifiedMembershipKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (hydratedFederationIdRef.current === federationId) return;
    hydratedFederationIdRef.current = federationId;

    let resolvedScenario = initialScenario;

    // Se a federação foi provisionada localmente pelo Passo 06, hidrata do manifesto salvo
    if (!resolvedScenario) {
      try {
        const rawDeployed = window.sessionStorage.getItem(
          WIZARD_STORAGE_KEYS.deployedFederation,
        );
        if (rawDeployed) {
          const parsedEnvelope = deployedEnvelopeSchema.safeParse(
            JSON.parse(rawDeployed),
          );
          if (
            parsedEnvelope.success &&
            parsedEnvelope.data.receipt.federationId === federationId &&
            parsedEnvelope.data.manifestSnapshot &&
            typeof parsedEnvelope.data.manifestSnapshot === "object"
          ) {
            resolvedScenario = buildOnboardingScenarioFromDeployManifest(
              federationId,
              parsedEnvelope.data.manifestSnapshot as FederationDeployManifest,
            );
          }
        }
      } catch {
        // Ignora storage inválido
      }
    }

    let persisted: PersistedOnboardingPatch | null = null;
    if (resolvedScenario) {
      try {
        const rawPersisted = window.sessionStorage.getItem(
          `${CLUB_ONBOARDING_STORAGE_PREFIX}${federationId}`,
        );
        if (rawPersisted) {
          const parsed = persistedOnboardingSchema.safeParse(
            JSON.parse(rawPersisted),
          );
          if (parsed.success) {
            persisted = {
              currentMemberClubId: parsed.data.currentMemberClubId,
              bindingOrigin: parsed.data.bindingOrigin ?? null,
              enteredWithoutClub: parsed.data.enteredWithoutClub,
              grantedStaffRole: parsed.data.grantedStaffRole ?? null,
              isDrawLocked: parsed.data.isDrawLocked,
              drawSeed: parsed.data.drawSeed,
              clubs: parsed.data.clubs,
              preferenceRequests: parsed.data.preferenceRequests,
              drawParticipants: parsed.data.drawParticipants,
              waitlist: parsed.data.waitlist,
              auditLog: parsed.data.auditLog,
            };
          }
        }
      } catch {
        // Ignora estado persistido corrompido
      }
    }

    dispatch({
      type: "HYDRATE",
      scenario: resolvedScenario,
      persisted,
    });
  }, [federationId, initialScenario]);

  // Persiste interações no sessionStorage escopado por federationId
  useEffect(() => {
    if (
      !state.isHydrated ||
      !state.scenario ||
      state.scenario.federationId !== federationId
    ) {
      return;
    }
    try {
      const payload: PersistedOnboardingPatch = {
        currentMemberClubId: state.currentMemberClubId,
        bindingOrigin: state.bindingOrigin,
        enteredWithoutClub: state.enteredWithoutClub,
        grantedStaffRole: state.grantedStaffRole,
        isDrawLocked: state.isDrawLocked,
        drawSeed: state.drawSeed,
        clubs: state.clubs,
        preferenceRequests: state.preferenceRequests,
        drawParticipants: state.drawParticipants,
        waitlist: state.waitlist,
        auditLog: state.auditLog,
      };
      window.sessionStorage.setItem(
        `${CLUB_ONBOARDING_STORAGE_PREFIX}${federationId}`,
        JSON.stringify(payload),
      );
      const membershipKey = [
        federationId,
        state.currentMemberClubId ?? "",
        state.bindingOrigin ?? "",
        state.enteredWithoutClub ? "1" : "0",
        state.grantedStaffRole ?? "",
        state.preferenceRequests.filter((r) => r.status === "pending").length,
        state.waitlist.length,
      ].join("|");
      if (
        lastNotifiedMembershipKeyRef.current !== null &&
        lastNotifiedMembershipKeyRef.current !== membershipKey
      ) {
        notifyUserMembershipsChanged();
      }
      lastNotifiedMembershipKeyRef.current = membershipKey;
    } catch {
      // Ignora erro de quota
    }
  }, [
    federationId,
    state.isHydrated,
    state.scenario,
    state.currentMemberClubId,
    state.bindingOrigin,
    state.enteredWithoutClub,
    state.grantedStaffRole,
    state.isDrawLocked,
    state.drawSeed,
    state.clubs,
    state.preferenceRequests,
    state.drawParticipants,
    state.waitlist,
    state.auditLog,
  ]);

  const currentMemberClub = useMemo(
    () =>
      state.currentMemberClubId
        ? state.clubs.find((club) => club.id === state.currentMemberClubId) ??
          null
        : null,
    [state.clubs, state.currentMemberClubId],
  );

  const pendingClaimClub = useMemo(
    () =>
      state.pendingClaimClubId
        ? state.clubs.find((club) => club.id === state.pendingClaimClubId) ??
          null
        : null,
    [state.clubs, state.pendingClaimClubId],
  );

  const currentUserPendingRequest = useMemo(() => {
    const userId = state.scenario?.currentUser.id;
    if (!userId) return null;
    return (
      state.preferenceRequests.find(
        (req) => req.memberId === userId && req.status === "pending",
      ) ?? null
    );
  }, [state.preferenceRequests, state.scenario?.currentUser.id]);

  const currentUserWaitlistEntry = useMemo(() => {
    const userId = state.scenario?.currentUser.id;
    if (!userId) return null;
    return state.waitlist.find((entry) => entry.memberId === userId) ?? null;
  }, [state.waitlist, state.scenario?.currentUser.id]);

  const drawSimulation = useMemo<ClubDrawSimulationResult | null>(() => {
    if (!state.scenario) return null;
    if (state.lockedDrawResult) {
      return state.lockedDrawResult;
    }
    return simulateClubDraw({
      clubs: state.clubs,
      participants: state.drawParticipants,
      seed: state.drawSeed,
      respectDivisions:
        state.scenario.divisions.length > 1 &&
        state.policy.respectDivisionsOnDraw,
    });
  }, [
    state.scenario,
    state.lockedDrawResult,
    state.clubs,
    state.drawParticipants,
    state.drawSeed,
    state.policy.respectDivisionsOnDraw,
  ]);

  const stats = useMemo(() => {
    const divisions = state.scenario?.divisions ?? [];
    const totalClubs = state.clubs.length;
    const occupiedClubs = state.clubs.filter(
      (club) => club.managerId !== null,
    ).length;
    const vacantClubs = totalClubs - occupiedClubs;
    const eligibleClubsCount = state.clubs.filter(
      (club) =>
        evaluateClubEligibility({
          club,
          policy: state.policy,
          divisions,
          isNewcomer: state.isNewcomerPreview,
          currentMemberClubId: state.currentMemberClubId,
        }).eligible,
    ).length;

    return {
      totalClubs,
      occupiedClubs,
      vacantClubs,
      eligibleClubsCount,
      waitlistCount: state.waitlist.length,
      pendingRequestsCount: state.preferenceRequests.filter(
        (req) => req.status === "pending",
      ).length,
      checkedInDrawCount: state.drawParticipants.filter((p) => p.checkedIn)
        .length,
    };
  }, [
    state.scenario?.divisions,
    state.clubs,
    state.policy,
    state.isNewcomerPreview,
    state.currentMemberClubId,
    state.waitlist.length,
    state.preferenceRequests,
    state.drawParticipants,
  ]);

  const setPerspective = useCallback((perspective: OnboardingPerspective) => {
    dispatch({ type: "SET_PERSPECTIVE", perspective });
  }, []);

  const setNewcomerPreview = useCallback((isNewcomer: boolean) => {
    dispatch({ type: "SET_NEWCOMER_PREVIEW", isNewcomer });
  }, []);

  const setPreviewMode = useCallback((mode: ClubAssignmentMode) => {
    dispatch({ type: "SET_PREVIEW_MODE", mode });
  }, []);

  const openClaimDialog = useCallback((clubId: string | null) => {
    dispatch({ type: "OPEN_CLAIM_DIALOG", clubId });
  }, []);

  const confirmClaimClub = useCallback(
    (simulateConcurrentConflict = false) => {
      if (!state.scenario || !pendingClaimClub) return;

      const result = tryClaimClub({
        clubs: state.clubs,
        divisions: state.scenario.divisions,
        policy: state.policy,
        clubId: pendingClaimClub.id,
        expectedVersion: simulateConcurrentConflict
          ? pendingClaimClub.version - 1
          : pendingClaimClub.version,
        member: {
          id: state.scenario.currentUser.id,
          name: state.scenario.currentUser.name,
          username: state.scenario.currentUser.username,
          isNewcomer: state.isNewcomerPreview,
          currentClubId: state.currentMemberClubId,
        },
        nowIso: new Date().toISOString(),
      });

      if (!result.ok) {
        dispatch({
          type: "OPEN_CLAIM_DIALOG",
          clubId: null,
        });
        dispatch({
          type: "SET_FEEDBACK",
          feedback: { tone: "error", text: result.message },
        });
        return;
      }

      dispatch({
        type: "COMPLETE_CLAIM",
        updatedClubs: result.updatedClubs,
        clubId: result.claimedClub.id,
        auditEntry: result.auditEntry,
      });
    },
    [
      state.scenario,
      pendingClaimClub,
      state.clubs,
      state.policy,
      state.isNewcomerPreview,
      state.currentMemberClubId,
    ],
  );

  const submitPreferenceRequest = useCallback(
    (params: {
      preferredClubIds: string[];
      anyAvailableClub: boolean;
      note: string;
    }) => {
      if (!state.scenario) return false;

      const validation = validatePreferenceRequest({
        policy: state.policy,
        clubs: state.clubs,
        divisions: state.scenario.divisions,
        preferredClubIds: params.preferredClubIds,
        anyAvailableClub: params.anyAvailableClub,
        note: params.note,
        isNewcomer: state.isNewcomerPreview,
        currentMemberClubId: state.currentMemberClubId,
      });

      if (!validation.isValid) {
        dispatch({
          type: "SET_FEEDBACK",
          feedback: {
            tone: "error",
            text:
              validation.violations[0]?.message ??
              "Revise sua lista de preferências antes de enviar.",
          },
        });
        return false;
      }

      const nowIso = new Date().toISOString();
      const request: ClubPreferenceRequest = {
        id: `req-${state.scenario.currentUser.id}-${Date.now()}`,
        memberId: state.scenario.currentUser.id,
        memberName: state.scenario.currentUser.name,
        memberUsername: state.scenario.currentUser.username,
        isNewcomer: state.isNewcomerPreview,
        preferredClubIds: params.anyAvailableClub
          ? []
          : [...params.preferredClubIds],
        anyAvailableClub: params.anyAvailableClub,
        note: params.note.trim(),
        status: "pending",
        assignedClubId: null,
        submittedAtIso: nowIso,
        resolvedAtIso: null,
        resolvedBy: null,
      };

      const auditEntry: ClubBindingAuditEntry = {
        id: `audit-pref-${Date.now()}`,
        action: "preference_submitted",
        actorName: state.scenario.currentUser.name,
        summary: params.anyAvailableClub
          ? `${state.scenario.currentUser.name} solicitou vínculo aceitando qualquer clube disponível.`
          : `${state.scenario.currentUser.name} enviou ${params.preferredClubIds.length} preferência(s) de clube para aprovação.`,
        timestampIso: nowIso,
      };

      dispatch({ type: "SUBMIT_PREFERENCES", request, auditEntry });
      return true;
    },
    [
      state.scenario,
      state.policy,
      state.clubs,
      state.isNewcomerPreview,
      state.currentMemberClubId,
    ],
  );

  const cancelCurrentUserRequest = useCallback(() => {
    if (!state.scenario || !currentUserPendingRequest) return;
    const nowIso = new Date().toISOString();
    dispatch({
      type: "CANCEL_PREFERENCES",
      requestId: currentUserPendingRequest.id,
      auditEntry: {
        id: `audit-pref-cancel-${Date.now()}`,
        action: "preference_cancelled",
        actorName: state.scenario.currentUser.name,
        summary: `${state.scenario.currentUser.name} cancelou o pedido de vínculo pendente.`,
        timestampIso: nowIso,
      },
    });
  }, [state.scenario, currentUserPendingRequest]);

  const assignClubAsAdmin = useCallback(
    (params: {
      clubId: string;
      targetMember: { id: string; name: string; username: string };
      requestId?: string;
    }) => {
      if (!state.scenario) return;
      const nowIso = new Date().toISOString();
      const result = assignClubByAdmin({
        clubs: state.clubs,
        clubId: params.clubId,
        targetMember: params.targetMember,
        adminName: state.scenario.organizerName,
        nowIso,
      });

      if (!result.ok) {
        dispatch({
          type: "SET_FEEDBACK",
          feedback: { tone: "error", text: result.message },
        });
        return;
      }

      dispatch({
        type: "ADMIN_ASSIGN_CLUB",
        updatedClubs: result.updatedClubs,
        targetMemberId: params.targetMember.id,
        assignedClubId: result.assignedClub.id,
        requestId: params.requestId,
        auditEntry: result.auditEntry,
        resolvedAtIso: nowIso,
      });
    },
    [state.scenario, state.clubs],
  );

  const rejectRequestAsAdmin = useCallback((requestId: string) => {
    dispatch({
      type: "ADMIN_REJECT_REQUEST",
      requestId,
      resolvedAtIso: new Date().toISOString(),
    });
  }, []);

  const toggleCurrentUserDrawCheckin = useCallback(() => {
    if (!state.scenario || state.isDrawLocked) return;
    dispatch({
      type: "TOGGLE_DRAW_CHECKIN",
      memberId: state.scenario.currentUser.id,
      nowIso: new Date().toISOString(),
    });
  }, [state.scenario, state.isDrawLocked]);

  const applyDrawSeed = useCallback(
    (seed: string) => {
      if (state.isDrawLocked) return;
      const trimmed = seed.trim();
      if (!trimmed) {
        dispatch({
          type: "SET_FEEDBACK",
          feedback: {
            tone: "error",
            text: "Informe uma seed válida para o sorteio de clubes.",
          },
        });
        return;
      }
      dispatch({ type: "SET_DRAW_SEED", seed: trimmed });
    },
    [state.isDrawLocked],
  );

  const rerollDrawSeed = useCallback(() => {
    if (state.isDrawLocked) return;
    dispatch({ type: "REROLL_DRAW_SEED" });
  }, [state.isDrawLocked]);

  const lockClubDraw = useCallback(() => {
    if (!state.scenario || !drawSimulation || state.isDrawLocked) return;
    if (drawSimulation.pairs.length === 0) {
      dispatch({
        type: "SET_FEEDBACK",
        feedback: {
          tone: "error",
          text: "É necessário ao menos 1 técnico confirmado no lobby e 1 clube disponível para executar o sorteio.",
        },
      });
      return;
    }

    const pairByClubId = new Map(
      drawSimulation.pairs.map((pair) => [pair.clubId, pair]),
    );
    const updatedClubs = state.clubs.map((club) => {
      const pair = pairByClubId.get(club.id);
      if (!pair) return club;
      return {
        ...club,
        managerId: pair.memberId,
        managerName: pair.memberName,
        managerUsername: pair.memberUsername,
        isEconomyFrozen: false,
        version: club.version + 1,
      };
    });

    const currentUserPair = drawSimulation.pairs.find(
      (pair) => pair.memberId === state.scenario?.currentUser.id,
    );

    const nowIso = new Date().toISOString();
    dispatch({
      type: "LOCK_CLUB_DRAW",
      updatedClubs,
      drawResult: drawSimulation,
      currentMemberClubId: currentUserPair?.clubId ?? null,
      auditEntry: {
        id: `audit-draw-lock-${drawSimulation.fingerprint}`,
        action: "club_draw_locked",
        actorName: state.scenario.organizerName,
        summary: `Sorteio oficial de clubes travado (seed ${drawSimulation.seed} • hash ${drawSimulation.fingerprint}) com ${drawSimulation.pairs.length} técnico(s) vinculados.`,
        timestampIso: nowIso,
        seed: drawSimulation.seed,
      },
    });
  }, [state.scenario, state.clubs, state.isDrawLocked, drawSimulation]);

  const joinWaitlist = useCallback(() => {
    if (!state.scenario) return;
    const nowIso = new Date().toISOString();
    const updatedWaitlist = joinWaitlistQueue(state.waitlist, {
      memberId: state.scenario.currentUser.id,
      memberName: state.scenario.currentUser.name,
      memberUsername: state.scenario.currentUser.username,
      joinedAtIso: nowIso,
    });
    const entry = updatedWaitlist.find(
      (item) => item.memberId === state.scenario?.currentUser.id,
    );
    dispatch({
      type: "JOIN_WAITLIST",
      waitlist: updatedWaitlist,
      auditEntry: {
        id: `audit-waitlist-join-${Date.now()}`,
        action: "waitlist_joined",
        actorName: state.scenario.currentUser.name,
        summary: `${state.scenario.currentUser.name} entrou na fila de espera (#${entry?.position ?? updatedWaitlist.length}).`,
        timestampIso: nowIso,
      },
    });
  }, [state.scenario, state.waitlist]);

  const leaveWaitlist = useCallback(() => {
    if (!state.scenario) return;
    const nowIso = new Date().toISOString();
    const updatedWaitlist = leaveWaitlistQueue(
      state.waitlist,
      state.scenario.currentUser.id,
    );
    dispatch({
      type: "LEAVE_WAITLIST",
      waitlist: updatedWaitlist,
      auditEntry: {
        id: `audit-waitlist-leave-${Date.now()}`,
        action: "waitlist_left",
        actorName: state.scenario.currentUser.name,
        summary: `${state.scenario.currentUser.name} deixou a fila de espera.`,
        timestampIso: nowIso,
      },
    });
  }, [state.scenario, state.waitlist]);

  const enterWithoutClub = useCallback(() => {
    if (!state.scenario) return;
    const nowIso = new Date().toISOString();
    dispatch({
      type: "ENTER_WITHOUT_CLUB",
      auditEntry: {
        id: `audit-noclub-${Date.now()}`,
        action: "entered_without_club",
        actorName: state.scenario.currentUser.name,
        summary: `${state.scenario.currentUser.name} ingressou na federação sem ocupar vaga de clube (modo leitura/gestão).`,
        timestampIso: nowIso,
      },
    });
  }, [state.scenario]);

  const exitWithoutClub = useCallback(() => {
    dispatch({ type: "EXIT_WITHOUT_CLUB" });
  }, []);

  const releaseCurrentClub = useCallback(() => {
    if (!state.scenario || !currentMemberClub) return;
    const nowIso = new Date().toISOString();
    const updatedClubs = state.clubs.map((club) =>
      club.id === currentMemberClub.id
        ? {
            ...club,
            managerId: null,
            managerName: null,
            managerUsername: null,
            isEconomyFrozen: state.scenario?.isMidSeason ?? false,
            version: club.version + 1,
          }
        : club,
    );
    dispatch({
      type: "RELEASE_CURRENT_CLUB",
      updatedClubs,
      auditEntry: {
        id: `audit-release-${currentMemberClub.id}-${Date.now()}`,
        action: "club_released",
        actorName: state.scenario.currentUser.name,
        summary: `${state.scenario.currentUser.name} liberou o comando de ${currentMemberClub.name} (prévia local).`,
        timestampIso: nowIso,
        clubId: currentMemberClub.id,
      },
    });
  }, [state.scenario, state.clubs, currentMemberClub]);

  const dismissFeedback = useCallback(() => {
    dispatch({ type: "SET_FEEDBACK", feedback: null });
  }, []);

  return {
    isHydrated: state.isHydrated,
    scenario: state.scenario,
    perspective: state.perspective,
    isNewcomerPreview: state.isNewcomerPreview,
    policy: state.policy,
    clubs: state.clubs,
    currentMemberClub,
    bindingOrigin: state.bindingOrigin,
    enteredWithoutClub: state.enteredWithoutClub,
    grantedStaffRole: state.grantedStaffRole,
    preferenceRequests: state.preferenceRequests,
    currentUserPendingRequest,
    waitlist: state.waitlist,
    currentUserWaitlistEntry,
    drawSeed: state.drawSeed,
    drawParticipants: state.drawParticipants,
    drawSimulation,
    isDrawLocked: state.isDrawLocked,
    auditLog: state.auditLog,
    pendingClaimClub,
    feedbackMessage: state.feedbackMessage,
    stats,
    setPerspective,
    setNewcomerPreview,
    setPreviewMode,
    openClaimDialog,
    confirmClaimClub,
    submitPreferenceRequest,
    cancelCurrentUserRequest,
    assignClubAsAdmin,
    rejectRequestAsAdmin,
    toggleCurrentUserDrawCheckin,
    applyDrawSeed,
    rerollDrawSeed,
    lockClubDraw,
    joinWaitlist,
    leaveWaitlist,
    enterWithoutClub,
    exitWithoutClub,
    releaseCurrentClub,
    dismissFeedback,
  };
}
