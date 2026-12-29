"use client";

import { useId } from "react";
import {
  Globe,
  Link2,
  Lock,
  Radio,
  RefreshCw,
  Rocket,
  Shield,
  Sparkles,
  Tag,
  Timer,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import { cn } from "@repo/ui/lib/utils";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import {
  CONNECTION_TYPE_PRESETS,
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
  type FederationLaunchMode,
  type FederationVisibility,
  type ReviewIdentityConfig,
} from "./review-types";

interface ReviewIdentitySectionProps {
  identity: ReviewIdentityConfig;
  optFileName: string | null;
  activeSeasonBlockedReason: string | null;
  hasSlugConflictError?: boolean;
  onNameChange: (name: string) => void;
  onSlugChange: (slug: string) => void;
  onSyncSlug: () => void;
  onUpdateIdentity: (patch: Partial<ReviewIdentityConfig>) => void;
  onVisibilityChange: (visibility: FederationVisibility) => void;
  onLaunchModeChange: (launchMode: FederationLaunchMode) => void;
}

export function ReviewIdentitySection({
  identity,
  optFileName,
  activeSeasonBlockedReason,
  hasSlugConflictError = false,
  onNameChange,
  onSlugChange,
  onSyncSlug,
  onUpdateIdentity,
  onVisibilityChange,
  onLaunchModeChange,
}: ReviewIdentitySectionProps) {
  const baseId = useId();
  const nameId = `${baseId}-name`;
  const nameHintId = `${baseId}-name-hint`;
  const slugId = `${baseId}-slug`;
  const slugHintId = `${baseId}-slug-hint`;
  const seasonId = `${baseId}-season`;
  const seasonHintId = `${baseId}-season-hint`;
  const patchId = `${baseId}-patch`;
  const patchHintId = `${baseId}-patch-hint`;
  const connectionId = `${baseId}-connection`;
  const connectionHintId = `${baseId}-connection-hint`;
  const descId = `${baseId}-description`;
  const descHintId = `${baseId}-description-hint`;

  const trimmedName = identity.federationName.trim();
  const isNameTooShort = trimmedName.length < MIN_FEDERATION_NAME_LENGTH;
  const isNameTooLong = trimmedName.length > MAX_FEDERATION_NAME_LENGTH;
  const isNameInvalid = isNameTooShort || isNameTooLong;

  const trimmedSlug = identity.slug.trim();
  const isSlugFormatInvalid =
    trimmedSlug.length < MIN_FEDERATION_SLUG_LENGTH ||
    trimmedSlug.length > MAX_FEDERATION_SLUG_LENGTH ||
    !SLUG_PATTERN.test(trimmedSlug);
  const isSlugInvalid = isSlugFormatInvalid || hasSlugConflictError;

  const trimmedSeason = identity.seasonName.trim();
  const isSeasonTooShort = trimmedSeason.length < MIN_SEASON_NAME_LENGTH;
  const isSeasonTooLong = trimmedSeason.length > MAX_SEASON_NAME_LENGTH;
  const isSeasonInvalid = isSeasonTooShort || isSeasonTooLong;

  const trimmedPatchLength = identity.patchLabel.trim().length;
  const isPatchTooLong = trimmedPatchLength > MAX_PATCH_LABEL_LENGTH;

  const rawConnectionLength = identity.connectionType.length;
  const isConnectionTooLong =
    rawConnectionLength > MAX_CONNECTION_TYPE_LENGTH;

  // Regra: A11-15 — contador alinhado exatamente ao `maxLength` real do textarea
  const rawDescLength = identity.description.length;
  const isDescriptionOver = rawDescLength > MAX_FEDERATION_DESCRIPTION_LENGTH;

  return (
    <div className="flex flex-col gap-6">
      <SectionCard
        id="step6-identity"
        headingLevel="h2"
        title="Identidade da Federação & Temporada"
        description="Defina como sua comunidade aparecerá no catálogo de federações, o servidor de jogo e o rótulo da primeira temporada."
        icon={<Tag className="size-4" />}
        badge={
          <span className="rounded-sm border border-primary/30 bg-primary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
            Obrigatório
          </span>
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Nome da Federação */}
          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor={nameId}
              className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
            >
              Nome da Federação *
            </Label>
            <Input
              id={nameId}
              type="text"
              value={identity.federationName}
              maxLength={MAX_FEDERATION_NAME_LENGTH}
              onChange={(event) => onNameChange(event.target.value)}
              placeholder="Ex.: Master Liga Brasil (MLB)"
              aria-required="true"
              aria-invalid={isNameInvalid}
              aria-describedby={nameHintId}
              className={cn(
                "h-10 bg-card/80 text-base md:text-sm",
                isNameInvalid
                  ? "border-destructive focus-visible:ring-destructive"
                  : "border-border/80",
              )}
            />
            <span
              id={nameHintId}
              className={cn(
                "font-sans text-[11px]",
                isNameInvalid ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {isNameTooShort
                ? `Informe pelo menos ${MIN_FEDERATION_NAME_LENGTH} caracteres.`
                : isNameTooLong
                  ? `Máximo de ${MAX_FEDERATION_NAME_LENGTH} caracteres.`
                  : "Exibido no cabeçalho, convites e catálogo público."}
            </span>
          </div>

          {/* Slug da URL */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor={slugId}
                className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
              >
                Identificador / Slug *
              </Label>
              {identity.slugTouched && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onSyncSlug}
                  className="h-6 cursor-pointer gap-1 px-2 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary hover:bg-secondary/10 hover:text-secondary focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <RefreshCw className="size-3" aria-hidden="true" />
                  Gerar do nome
                </Button>
              )}
            </div>
            <div
              className={cn(
                "flex h-10 items-center overflow-hidden rounded-md border bg-card/80 transition-colors focus-within:ring-1",
                isSlugInvalid
                  ? "border-destructive focus-within:ring-destructive"
                  : "border-border/80 focus-within:ring-ring",
              )}
            >
              <span
                aria-hidden="true"
                className="flex h-full shrink-0 items-center gap-1 border-r border-border/60 bg-muted/40 px-2.5 font-mono text-xs text-muted-foreground select-none"
              >
                <Link2 className="size-3.5" />
                <span>/f/</span>
              </span>
              <Input
                id={slugId}
                data-field="federation-slug"
                type="text"
                value={identity.slug}
                maxLength={MAX_FEDERATION_SLUG_LENGTH}
                onChange={(event) => onSlugChange(event.target.value)}
                placeholder="master-liga-brasil"
                aria-required="true"
                aria-invalid={isSlugInvalid}
                aria-describedby={slugHintId}
                className="h-full border-0 bg-transparent px-3 font-mono text-base shadow-none focus-visible:ring-0 md:text-sm"
              />
            </div>
            <span
              id={slugHintId}
              className={cn(
                "font-sans text-[11px]",
                isSlugInvalid ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {hasSlugConflictError
                ? "Este slug já está em uso por outra federação. Escolha um identificador diferente."
                : isSlugFormatInvalid
                  ? `Use de ${MIN_FEDERATION_SLUG_LENGTH} a ${MAX_FEDERATION_SLUG_LENGTH} caracteres (letras minúsculas, números e hífens).`
                  : "Link direto compartilhável (/f/slug) que redireciona à federação."}
            </span>
          </div>

          {/* Nome da Temporada */}
          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor={seasonId}
              className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
            >
              Temporada Inicial *
            </Label>
            <Input
              id={seasonId}
              type="text"
              value={identity.seasonName}
              maxLength={MAX_SEASON_NAME_LENGTH}
              onChange={(event) =>
                onUpdateIdentity({ seasonName: event.target.value })
              }
              placeholder="Ex.: Temporada 01 — 2026"
              aria-required="true"
              aria-invalid={isSeasonInvalid}
              aria-describedby={seasonHintId}
              className={cn(
                "h-10 bg-card/80 text-base md:text-sm",
                isSeasonInvalid
                  ? "border-destructive focus-visible:ring-destructive"
                  : "border-border/80",
              )}
            />
            <span
              id={seasonHintId}
              className={cn(
                "font-sans text-[11px]",
                isSeasonInvalid ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {isSeasonTooShort
                ? `Informe pelo menos ${MIN_SEASON_NAME_LENGTH} caracteres para a temporada.`
                : isSeasonTooLong
                  ? `Máximo de ${MAX_SEASON_NAME_LENGTH} caracteres.`
                  : "Identifica o primeiro ciclo no calendário e no histórico."}
            </span>
          </div>

          {/* Patch / Base */}
          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor={patchId}
              className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
            >
              Patch / Option File Base
            </Label>
            <Input
              id={patchId}
              type="text"
              value={identity.patchLabel}
              maxLength={MAX_PATCH_LABEL_LENGTH}
              onChange={(event) =>
                onUpdateIdentity({ patchLabel: event.target.value })
              }
              placeholder={optFileName ?? "Ex.: PES 6 Vanilla, MLB Patch..."}
              aria-invalid={isPatchTooLong}
              aria-describedby={patchHintId}
              className={cn(
                "h-10 bg-card/80 text-base md:text-sm",
                isPatchTooLong
                  ? "border-destructive focus-visible:ring-destructive"
                  : "border-border/80",
              )}
            />
            <span
              id={patchHintId}
              className={cn(
                "font-sans text-[11px]",
                isPatchTooLong ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {isPatchTooLong
                ? `Máximo de ${MAX_PATCH_LABEL_LENGTH} caracteres.`
                : "Identifica o patch ou Option File usado como base da temporada."}
            </span>
          </div>
        </div>

        {/* Plataforma / Servidor (connectionType — A11-08, FED-CAD-01) */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label
              htmlFor={connectionId}
              className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground inline-flex items-center gap-1.5"
            >
              <Radio className="size-3 text-secondary" aria-hidden="true" />
              Plataforma / Servidor (Opcional)
            </Label>
            <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
              {rawConnectionLength}/{MAX_CONNECTION_TYPE_LENGTH}
            </span>
          </div>

          <Input
            id={connectionId}
            type="text"
            value={identity.connectionType}
            maxLength={MAX_CONNECTION_TYPE_LENGTH}
            onChange={(event) =>
              onUpdateIdentity({ connectionType: event.target.value })
            }
            placeholder="Ex.: PES6J, Radmin VPN, ZeroTier, PS2 / Parsec..."
            aria-invalid={isConnectionTooLong}
            aria-describedby={connectionHintId}
            className={cn(
              "h-10 bg-card/80 text-base md:text-sm",
              isConnectionTooLong
                ? "border-destructive focus-visible:ring-destructive"
                : "border-border/80",
            )}
          />

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Sugestões rápidas de plataforma e servidor"
          >
            {CONNECTION_TYPE_PRESETS.map((preset) => {
              const isSelected =
                identity.connectionType.trim().toLowerCase() ===
                preset.toLowerCase();
              return (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onUpdateIdentity({ connectionType: preset })}
                  className={cn(
                    "rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected
                      ? "border-secondary/50 bg-secondary/15 text-secondary"
                      : "border-border/60 bg-card/50 text-muted-foreground hover:border-border hover:text-foreground",
                  )}
                >
                  {preset}
                </button>
              );
            })}
          </div>

          <span
            id={connectionHintId}
            className={cn(
              "font-sans text-[11px]",
              isConnectionTooLong ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {isConnectionTooLong
              ? `Máximo de ${MAX_CONNECTION_TYPE_LENGTH} caracteres.`
              : "Pré-sugerido a partir da plataforma do Option File. Deixe vazio se não quiser exibir no catálogo."}
          </span>
        </div>

        {/* Descrição */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label
              htmlFor={descId}
              className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
            >
              Descrição da Comunidade (Opcional)
            </Label>
            <span
              className={cn(
                "font-mono text-[10px] tabular-nums",
                isDescriptionOver
                  ? "font-bold text-destructive"
                  : "text-muted-foreground",
              )}
            >
              {rawDescLength}/{MAX_FEDERATION_DESCRIPTION_LENGTH}
            </span>
          </div>
          <textarea
            id={descId}
            rows={3}
            value={identity.description}
            maxLength={MAX_FEDERATION_DESCRIPTION_LENGTH}
            onChange={(event) =>
              onUpdateIdentity({ description: event.target.value })
            }
            placeholder="Resuma o estilo da liga, ritmo de jogos por semana, servidor utilizado e diferenciais..."
            aria-invalid={isDescriptionOver}
            aria-describedby={descHintId}
            className={cn(
              "w-full rounded-md border bg-card/80 px-3 py-2 text-base text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm",
              isDescriptionOver
                ? "border-destructive focus-visible:ring-destructive"
                : "border-border/80",
            )}
          />
          <span
            id={descHintId}
            className={cn(
              "font-sans text-[11px]",
              isDescriptionOver ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {isDescriptionOver
              ? `Reduza a descrição para até ${MAX_FEDERATION_DESCRIPTION_LENGTH} caracteres.`
              : "Exibida no card do catálogo e no modal de detalhes da federação."}
          </span>
        </div>
      </SectionCard>

      <SectionCard
        id="step6-publication"
        headingLevel="h2"
        title="Visibilidade & Estado Inicial de Lançamento"
        description="Defina quem pode solicitar filiação à federação e em qual estágio operacional ela será criada."
        icon={<Rocket className="size-4" />}
        accent="secondary"
      >
        <SelectableOptionGroup
          id={`${baseId}-visibility-group`}
          label="Política de Admissão & Visibilidade"
          labelIcon={<Globe className="size-3.5" />}
          gridClassName="grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-3"
        >
          <SelectableOptionCard
            selected={identity.visibility === "public"}
            onSelect={() => onVisibilityChange("public")}
            title="Pública"
            description="Listada em Explorar Federações com entrada imediata para técnicos enquanto houver vagas."
            icon={<Globe className="size-5" />}
            footerLabel="Acesso"
            footerBadge="Aberto"
          />
          <SelectableOptionCard
            selected={identity.visibility === "request"}
            onSelect={() => onVisibilityChange("request")}
            title="Sob Aprovação"
            description="Visível no catálogo, mas cada técnico precisa ser aprovado por um administrador antes de assumir clube."
            icon={<Shield className="size-5" />}
            footerLabel="Acesso"
            footerBadge="Comissão"
          />
          <SelectableOptionCard
            selected={identity.visibility === "private"}
            onSelect={() => onVisibilityChange("private")}
            title="Privada"
            description="Oculta do catálogo público. Apenas técnicos com o código de convite exclusivo podem ingressar."
            icon={<Lock className="size-5" />}
            footerLabel="Acesso"
            footerBadge="Convite"
          />
        </SelectableOptionGroup>

        <SelectableOptionGroup
          id={`${baseId}-launch-group`}
          label="Estado Inicial Pós-Deploy"
          labelIcon={<Sparkles className="size-3.5" />}
          accent="secondary"
          gridClassName="grid-cols-1 sm:grid-cols-2 gap-3"
        >
          <SelectableOptionCard
            selected={identity.launchMode === "open_registrations"}
            focusable={Boolean(activeSeasonBlockedReason)}
            onSelect={() => onLaunchModeChange("open_registrations")}
            accent="secondary"
            title="Inscrições Abertas (Pré-Temporada)"
            description="Cria a federação em pré-temporada pronta para receber técnicos, distribuir clubes e executar o draft antes de abrir a Rodada 01."
            icon={<Timer className="size-5" />}
            footerLabel="Status"
            footerBadge="Recomendado"
          />
          <SelectableOptionCard
            selected={identity.launchMode === "active_season"}
            onSelect={() => onLaunchModeChange("active_season")}
            disabled={Boolean(activeSeasonBlockedReason)}
            lockedHint={activeSeasonBlockedReason ?? undefined}
            accent="secondary"
            title="Temporada Ativa Imediata"
            description="Publica a federação já com os elencos pré-sorteados, ledger inicial creditado e calendário liberado para a primeira rodada."
            icon={<Rocket className="size-5" />}
            footerLabel="Status"
            footerBadge="Ao Vivo"
          />
        </SelectableOptionGroup>
      </SectionCard>
    </div>
  );
}
