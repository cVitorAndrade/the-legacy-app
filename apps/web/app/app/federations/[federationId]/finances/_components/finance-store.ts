/**
 * @deprecated Store legado em `sessionStorage` — não utilizado pela rota `/finances`
 * (que opera 100% via API real). Mantido temporariamente apenas até a migração do
 * Header HUD, Dashboard (`/app`) e protótipo `/market` nos Blocos `7B`/`7C` (`A15-09`).
 */
import z from "zod";
import { WIZARD_STORAGE_KEYS } from "../../../new/_shared/wizard-steps";
import { parseStep3FinancesStorage } from "../../../new/_shared/wizard-storage-schemas";
import type { FinancesConfig } from "../../../new/finances/_components/finances-types";
import { loadDeployedWizardScenario } from "../../../_shared/federation-invites-store";
import type { ClubFinanceState } from "./finance-engine";

export const FEDERATION_FINANCES_STORAGE_PREFIX =
  "the-legacy:federation-finances:v1:";

export const CLUB_FINANCES_UPDATED_EVENT =
  "the-legacy:club-finances-updated";

const ledgerCategorySchema = z.enum([
  "opening_balance",
  "auction_win",
  "transfer_in",
  "transfer_out",
  "salary_payroll",
  "match_bonus",
  "match_penalty",
  "season_prize",
  "cup_prize",
  "fixed_revenue",
  "market_tax",
  "release_refund",
  "escrow_hold",
  "escrow_release",
  "admin_adjustment",
  "fine",
  "reversal",
]);

const ledgerEntrySchema = z.object({
  id: z.string().min(1),
  federationId: z.string().min(1),
  clubId: z.string().min(1),
  sequence: z.number().int().min(1),
  direction: z.enum(["credit", "debit"]),
  amount: z.number().int().positive(),
  signedAmount: z.number().int(),
  escrowDelta: z.number().int(),
  category: ledgerCategorySchema,
  description: z.string().min(1),
  causeRef: z.string().min(1),
  counterpartyLabel: z.string().min(1),
  actorName: z.string().min(1),
  actorRole: z.enum(["owner", "admin", "commissioner", "member", "system"]),
  idempotencyKey: z.string().min(1),
  reversedEntryId: z.string().min(1).nullable(),
  roundNumber: z.number().int().min(0).nullable(),
  createdAtIso: z.string().min(1),
  metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
});

const financeAuditEntrySchema = z.object({
  id: z.string().min(1),
  action: z.enum([
    "ledger_initialized",
    "admin_adjustment_posted",
    "entry_reversed",
    "round_settled",
  ]),
  actorName: z.string().min(1),
  summary: z.string().min(1),
  timestampIso: z.string().min(1),
});

const clubFinanceStateSchema = z
  .object({
    federationId: z.string().min(1),
    clubId: z.string().min(1),
    clubName: z.string().min(1),
    currencySymbol: z.string().min(1),
    currentRoundNumber: z.number().int().min(0),
    entries: z.array(ledgerEntrySchema),
    auditLog: z.array(financeAuditEntrySchema),
    version: z.number().int().min(1),
  })
  .superRefine((data, ctx) => {
    const entryIds = new Set<string>();
    const idempotencyKeys = new Set<string>();
    const reversedTargets = new Set<string>();
    let escrowSum = 0;

    for (let i = 0; i < data.entries.length; i += 1) {
      const entry = data.entries[i]!;

      // 1. Escopo multi-tenant por lançamento
      if (
        entry.federationId !== data.federationId ||
        entry.clubId !== data.clubId
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["entries", i],
          message: "Lançamento pertence a outro tenant/clube.",
        });
      }

      // 2. Sequência estritamente monotônica (append-only)
      if (entry.sequence !== i + 1) {
        ctx.addIssue({
          code: "custom",
          path: ["entries", i, "sequence"],
          message: `Sequência fora de ordem: esperado ${i + 1}, recebido ${entry.sequence}.`,
        });
      }

      // 3. Coerência de sinal e valor inteiro
      const expectedSigned =
        entry.direction === "credit" ? entry.amount : -entry.amount;
      if (entry.signedAmount !== expectedSigned) {
        ctx.addIssue({
          code: "custom",
          path: ["entries", i, "signedAmount"],
          message: "Valor assinado incompatível com direção e montante.",
        });
      }

      // 4. Unicidade de ID e chave de idempotência
      if (entryIds.has(entry.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["entries", i, "id"],
          message: `ID de lançamento duplicado: ${entry.id}`,
        });
      }
      if (idempotencyKeys.has(entry.idempotencyKey)) {
        ctx.addIssue({
          code: "custom",
          path: ["entries", i, "idempotencyKey"],
          message: `Chave de idempotência duplicada: ${entry.idempotencyKey}`,
        });
      }

      // 5. Integridade de estornos (referencia lançamento anterior e sem duplo estorno)
      if (entry.category === "reversal") {
        if (!entry.reversedEntryId || !entryIds.has(entry.reversedEntryId)) {
          ctx.addIssue({
            code: "custom",
            path: ["entries", i, "reversedEntryId"],
            message: "Estorno deve referenciar um lançamento anterior existente.",
          });
        } else if (reversedTargets.has(entry.reversedEntryId)) {
          ctx.addIssue({
            code: "custom",
            path: ["entries", i, "reversedEntryId"],
            message: `Duplo estorno detectado para ${entry.reversedEntryId}.`,
          });
        } else {
          reversedTargets.add(entry.reversedEntryId);
        }
      } else if (entry.reversedEntryId !== null) {
        ctx.addIssue({
          code: "custom",
          path: ["entries", i, "reversedEntryId"],
          message: "Apenas lançamentos de estorno podem preencher reversedEntryId.",
        });
      }

      entryIds.add(entry.id);
      idempotencyKeys.add(entry.idempotencyKey);
      escrowSum += entry.escrowDelta;

      if (escrowSum < 0) {
        ctx.addIssue({
          code: "custom",
          path: ["entries", i, "escrowDelta"],
          message:
            "Saldo acumulado reservado em escrow não pode ficar negativo em nenhum ponto do ledger.",
        });
      }
    }
  });

export function buildFinanceStorageKey(
  federationId: string,
  clubId: string,
): string {
  return `${FEDERATION_FINANCES_STORAGE_PREFIX}${encodeURIComponent(federationId)}:${encodeURIComponent(clubId)}`;
}

/**
 * Valida payload externo do ledger financeiro contra schema Zod e escopo multi-tenant.
 */
export function parsePersistedClubFinanceState(
  raw: unknown,
  expectedFederationId: string,
  expectedClubId: string,
): ClubFinanceState | null {
  const parsed = clubFinanceStateSchema.safeParse(raw);
  if (!parsed.success) return null;
  if (
    parsed.data.federationId !== expectedFederationId ||
    parsed.data.clubId !== expectedClubId
  ) {
    return null;
  }
  return parsed.data;
}

export function loadPersistedClubFinanceState(
  federationId: string,
  clubId: string,
): ClubFinanceState | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(
      buildFinanceStorageKey(federationId, clubId),
    );
    if (!raw) return null;
    return parsePersistedClubFinanceState(
      JSON.parse(raw) as unknown,
      federationId,
      clubId,
    );
  } catch {
    return null;
  }
}

export function savePersistedClubFinanceState(
  federationId: string,
  clubId: string,
  state: ClubFinanceState,
): boolean {
  if (typeof window === "undefined") return false;
  if (state.federationId !== federationId || state.clubId !== clubId) {
    return false;
  }

  try {
    window.sessionStorage.setItem(
      buildFinanceStorageKey(federationId, clubId),
      JSON.stringify(state),
    );
    window.dispatchEvent(
      new CustomEvent(CLUB_FINANCES_UPDATED_EVENT, {
        detail: { federationId, clubId },
      }),
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Lê o saldo contábil e livre mais recente persistido no ledger do clube
 * para manter o HUD superior e o Painel da Federação em sincronia.
 */
export function loadLiveClubFinanceSnapshot(
  federationId: string,
  clubId: string,
): { accountingBalance: number; availableBalance: number; escrowReserved: number } | null {
  const persisted = loadPersistedClubFinanceState(federationId, clubId);
  if (!persisted) return null;

  let availableBalance = 0;
  let escrowReserved = 0;
  for (const entry of persisted.entries) {
    availableBalance += entry.signedAmount;
    escrowReserved += entry.escrowDelta;
  }
  return {
    accountingBalance: availableBalance + escrowReserved,
    availableBalance,
    escrowReserved,
  };
}

export function loadWizardFinancesConfigOverride(
  federationId: string,
): Partial<FinancesConfig> | null {
  if (typeof window === "undefined") return null;

  try {
    const deployed = loadDeployedWizardScenario();
    if (!deployed || deployed.federationId !== federationId) {
      return null;
    }

    const rawStep3 = window.sessionStorage.getItem(
      WIZARD_STORAGE_KEYS.step3Finances,
    );
    if (!rawStep3) return null;
    const parsed = parseStep3FinancesStorage(JSON.parse(rawStep3));
    if (!parsed?.config) return null;
    return parsed.config as Partial<FinancesConfig>;
  } catch {
    return null;
  }
}
