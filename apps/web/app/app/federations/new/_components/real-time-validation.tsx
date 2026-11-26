"use client";

import {
  Crosshair,
  Hand,
  Lock,
  Shield,
  ShieldCheck,
  Star,
  Swords,
  User,
} from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardFooter,
  CardContent,
} from "@repo/ui/components/ui/card";
import { Button } from "@repo/ui/components/ui/button";
import { ValidationAlertCard } from "../../../../../components/validation-alert-card";
import type { PositionCounts } from "./squad-structure";

interface RealTimeValidationProps {
  totalSelectedPlayers?: number;
  clubsCount?: number;
  positionCounts?: PositionCounts;
}

function scrollToStepSection(sectionId: string) {
  const element = document.getElementById(sectionId);
  if (!element) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  element.scrollIntoView({
    behavior: prefersReducedMotion ? "auto" : "smooth",
    block: "start",
  });
}

export function RealTimeValidation({
  totalSelectedPlayers = 600,
  clubsCount = 32,
  positionCounts = {
    goalkeepers: 2,
    defenders: 6,
    midfielders: 8,
    forwards: 4,
  },
}: RealTimeValidationProps) {
  const currentPoolCounts = {
    goalkeepers: 60,
    defenders: 195,
    midfielders: 260,
    forwards: 160,
  };

  const reqGk = positionCounts.goalkeepers * clubsCount;
  const reqDef = positionCounts.defenders * clubsCount;
  const reqMid = positionCounts.midfielders * clubsCount;
  const reqFwd = positionCounts.forwards * clubsCount;

  const isGkValid = currentPoolCounts.goalkeepers >= reqGk;
  const isDefValid = currentPoolCounts.defenders >= reqDef;
  const isMidValid = currentPoolCounts.midfielders >= reqMid;
  const isFwdValid = currentPoolCounts.forwards >= reqFwd;

  const totalPlayersPerClub =
    positionCounts.goalkeepers +
    positionCounts.defenders +
    positionCounts.midfielders +
    positionCounts.forwards;

  const requiredTotalForDraft = totalPlayersPerClub * clubsCount;

  const isReadyForDraft = totalSelectedPlayers >= requiredTotalForDraft;
  const missingPlayers = Math.max(
    0,
    requiredTotalForDraft - totalSelectedPlayers,
  );
  const surplusPlayers = Math.max(
    0,
    totalSelectedPlayers - requiredTotalForDraft,
  );

  // Mocks de validação externa para exemplificar as cores no checklist
  const isForeignerLimitValid = true;

  return (
    <Card className="w-full col-span-2 lg:h-screen flex flex-col shrink-0 lg:sticky lg:top-0 overflow-hidden bg-bento-card border-l border-border shadow-2xl rounded-none">
      <CardHeader className="border-b border-border/50 bg-card/30 p-4 flex flex-col gap-5 shrink-0">
        <div className="flex justify-between items-center">
          <CardTitle className="font-heading font-black text-xl tracking-tight uppercase text-foreground">
            Validação do Plantel
          </CardTitle>
          <ShieldCheck
            aria-hidden="true"
            className={`w-6 h-6 transition-colors ${
              isReadyForDraft && isForeignerLimitValid
                ? "text-primary"
                : "text-destructive"
            }`}
          />
        </div>

        <div className="grid grid-cols-3 bg-card border border-border rounded-md overflow-hidden text-center divide-x divide-border shadow-sm tabular-nums">
          <div className="px-2 py-2 bg-background/50 flex flex-col items-center justify-center">
            <div className="text-[10px] font-heading font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5 mb-0.5">
              <Shield className="w-3 h-3" aria-hidden="true" />
              Clubes
            </div>
            <div className="text-lg font-heading font-bold text-foreground">
              {clubsCount}
            </div>
          </div>

          <div className="px-2 py-2 bg-background/50 flex flex-col items-center justify-center">
            <div className="text-[10px] font-heading font-semibold uppercase tracking-widest text-muted-foreground mb-0.5">
              Mínimo p/ Draft
            </div>
            <div className="text-lg font-heading font-bold text-foreground">
              {requiredTotalForDraft}
            </div>
          </div>

          <div
            className={`px-2 py-2 flex flex-col items-center justify-center border-b-2 transition-colors ${
              isReadyForDraft
                ? "border-primary bg-primary/5"
                : "border-destructive bg-destructive/5"
            }`}
          >
            <div className="text-[10px] font-heading font-semibold uppercase tracking-widest text-muted-foreground mb-0.5">
              Selecionados
            </div>
            <div
              className={`text-lg font-heading font-bold transition-colors ${
                isReadyForDraft ? "text-primary" : "text-destructive"
              }`}
            >
              {totalSelectedPlayers}
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 overflow-y-auto p-4 space-y-8 scrollbar-thin">
        <section className="space-y-4">
          <h3 className="font-heading font-semibold text-sm uppercase tracking-widest flex items-center gap-2 text-muted-foreground">
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full shadow-sm bg-quaternary"
            />
            Validação de Regras de Posição
          </h3>

          <div className="grid grid-cols-2 gap-3 tabular-nums">
            {/* Goleiros */}
            <div
              className={`p-3 rounded-lg flex flex-col items-center justify-center gap-1.5 border transition-all duration-300 ${
                isGkValid
                  ? "bg-muted/20 border-pos-goalkeeper/30 hover:bg-pos-goalkeeper/5"
                  : "bg-destructive/5 border-destructive/40 shadow-[0_0_10px_var(--destructive)_inset]"
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Hand
                  aria-hidden="true"
                  className={`w-3.5 h-3.5 ${isGkValid ? "text-pos-goalkeeper" : "text-destructive"}`}
                />
                <span
                  className={`text-[10px] tracking-widest uppercase font-bold ${isGkValid ? "text-pos-goalkeeper" : "text-destructive"}`}
                >
                  Goleiros
                </span>
              </div>
              <span
                className={`font-heading font-black text-2xl ${isGkValid ? "text-foreground" : "text-destructive motion-safe:animate-pulse"}`}
              >
                {currentPoolCounts.goalkeepers}{" "}
                <span
                  className={`text-sm font-bold ${isGkValid ? "text-muted-foreground" : "text-destructive/70"}`}
                >
                  / {reqGk}
                </span>
              </span>
            </div>

            {/* Defensores */}
            <div
              className={`p-3 rounded-lg flex flex-col items-center justify-center gap-1.5 border transition-all duration-300 ${
                isDefValid
                  ? "bg-muted/20 border-pos-defender/30 hover:bg-pos-defender/5"
                  : "bg-destructive/5 border-destructive/40 shadow-[0_0_10px_var(--destructive)_inset]"
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Shield
                  aria-hidden="true"
                  className={`w-3.5 h-3.5 ${isDefValid ? "text-pos-defender" : "text-destructive"}`}
                />
                <span
                  className={`text-[10px] tracking-widest uppercase font-bold ${isDefValid ? "text-pos-defender" : "text-destructive"}`}
                >
                  Defensores
                </span>
              </div>
              <span
                className={`font-heading font-black text-2xl ${isDefValid ? "text-foreground" : "text-destructive motion-safe:animate-pulse"}`}
              >
                {currentPoolCounts.defenders}{" "}
                <span
                  className={`text-sm font-bold ${isDefValid ? "text-muted-foreground" : "text-destructive/70"}`}
                >
                  / {reqDef}
                </span>
              </span>
            </div>

            {/* Meio-Campo */}
            <div
              className={`p-3 rounded-lg flex flex-col items-center justify-center gap-1.5 border transition-all duration-300 ${
                isMidValid
                  ? "bg-muted/20 border-pos-midfielder/30 hover:bg-pos-midfielder/5"
                  : "bg-destructive/5 border-destructive/40 shadow-[0_0_10px_var(--destructive)_inset]"
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Crosshair
                  aria-hidden="true"
                  className={`w-3.5 h-3.5 ${isMidValid ? "text-pos-midfielder" : "text-destructive"}`}
                />
                <span
                  className={`text-[10px] tracking-widest uppercase font-bold ${isMidValid ? "text-pos-midfielder" : "text-destructive"}`}
                >
                  Meio-Campo
                </span>
              </div>
              <span
                className={`font-heading font-black text-2xl ${isMidValid ? "text-foreground" : "text-destructive motion-safe:animate-pulse"}`}
              >
                {currentPoolCounts.midfielders}{" "}
                <span
                  className={`text-sm font-bold ${isMidValid ? "text-muted-foreground" : "text-destructive/70"}`}
                >
                  / {reqMid}
                </span>
              </span>
            </div>

            {/* Atacantes */}
            <div
              className={`p-3 rounded-lg flex flex-col items-center justify-center gap-1.5 border transition-all duration-300 ${
                isFwdValid
                  ? "bg-muted/20 border-pos-forward/30 hover:bg-pos-forward/5"
                  : "bg-destructive/5 border-destructive/40 shadow-[0_0_10px_var(--destructive)_inset]"
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Swords
                  aria-hidden="true"
                  className={`w-3.5 h-3.5 ${isFwdValid ? "text-pos-forward" : "text-destructive"}`}
                />
                <span
                  className={`text-[10px] tracking-widest uppercase font-bold ${isFwdValid ? "text-pos-forward" : "text-destructive"}`}
                >
                  Atacantes
                </span>
              </div>
              <span
                className={`font-heading font-black text-2xl ${isFwdValid ? "text-foreground" : "text-destructive motion-safe:animate-pulse"}`}
              >
                {currentPoolCounts.forwards}{" "}
                <span
                  className={`text-sm font-bold ${isFwdValid ? "text-muted-foreground" : "text-destructive/70"}`}
                >
                  / {reqFwd}
                </span>
              </span>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="font-heading font-semibold text-sm uppercase tracking-widest flex items-center gap-2 text-muted-foreground">
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full shadow-sm bg-secondary"
            />
            Checklist de Regras
          </h3>

          <div className="space-y-3">
            {!isReadyForDraft ? (
              <ValidationAlertCard
                severity="error"
                title="Plantel Incompleto"
                description={
                  <>
                    Faltam{" "}
                    <strong className="text-destructive">
                      {missingPlayers} jogadores
                    </strong>
                    . O formato exige {requiredTotalForDraft} atletas.
                  </>
                }
                actions={[
                  {
                    key: "go-players",
                    label: "Ir para Jogadores",
                    onClick: () => scrollToStepSection("step1-player-selector"),
                  },
                ]}
              />
            ) : (
              <ValidationAlertCard
                severity="success"
                title="Capacidade Atingida"
                description={`A base possui o número mínimo de ${requiredTotalForDraft} jogadores necessários para sortear os elencos.`}
              />
            )}

            {isReadyForDraft &&
              (surplusPlayers < 30 ? (
                <ValidationAlertCard
                  severity="warning"
                  title="Baixo Volume de Leilão"
                  description={
                    <>
                      Apenas{" "}
                      <strong className="text-quaternary">
                        {surplusPlayers} jogadores
                      </strong>{" "}
                      irão a leilão. Recomendamos ao menos 30 excedentes para um
                      mercado mais dinâmico.
                    </>
                  }
                  actions={[
                    {
                      key: "go-players-surplus",
                      label: "Ir para Jogadores",
                      onClick: () =>
                        scrollToStepSection("step1-player-selector"),
                    },
                  ]}
                />
              ) : (
                <ValidationAlertCard
                  severity="info"
                  title="Draft & Mercado Livre"
                  description={
                    <>
                      Sorteio de {requiredTotalForDraft} vagas garantido. Os{" "}
                      <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                        {surplusPlayers} excedentes
                      </strong>{" "}
                      irão movimentar o mercado.
                    </>
                  }
                />
              ))}

            <ValidationAlertCard
              severity="success"
              icon={<Star className="w-5 h-5" aria-hidden="true" />}
              title="Restrição de Overall"
              description="Todos os jogadores da base selecionada respeitam o limite máximo de overall (Máx: 85) permitido pela liga."
            />

            <ValidationAlertCard
              severity="error"
              icon={<Star className="w-5 h-5" aria-hidden="true" />}
              title="Estouro de Overall Detectado"
              description={
                <>
                  Foram encontrados{" "}
                  <strong className="text-destructive">3 jogadores</strong> com
                  Overall acima do limite (85). Remova-os da base.
                </>
              }
              actions={[
                {
                  key: "go-overall",
                  label: "Ir para Regras de OVR",
                  onClick: () => scrollToStepSection("step1-overall-rules"),
                },
                {
                  key: "go-players-ovr",
                  label: "Ir para Jogadores",
                  onClick: () => scrollToStepSection("step1-player-selector"),
                },
              ]}
            />

            <ValidationAlertCard
              severity="error"
              icon={<User className="w-5 h-5" aria-hidden="true" />}
              title="Escassez de Posição Detectada"
              description="A base atual possui apenas 18 Goleiros (GK). O regulamento exige no mínimo 20 para garantir 2 por time. Altere as regras ou a base."
              actions={[
                {
                  key: "go-squad",
                  label: "Ir para Estrutura do Plantel",
                  onClick: () => scrollToStepSection("step1-squad-structure"),
                },
                {
                  key: "go-players-pos",
                  label: "Ir para Jogadores",
                  onClick: () => scrollToStepSection("step1-player-selector"),
                },
              ]}
            />
          </div>
        </section>
      </CardContent>

      <div className="bg-card/50 border-t border-border mt-auto shrink-0">
        <CardFooter className="p-6 flex-col bg-transparent z-10 border-none">
          <Button
            type="button"
            disabled={!isReadyForDraft || !isForeignerLimitValid}
            className={`w-full h-12 font-heading font-bold text-sm uppercase tracking-widest flex items-center justify-center gap-2 transition-all duration-300 ${
              isReadyForDraft && isForeignerLimitValid
                ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:scale-[1.02] shadow-[0_0_15px_var(--primary)]"
                : "bg-muted text-muted-foreground opacity-60"
            }`}
          >
            {isReadyForDraft && isForeignerLimitValid ? (
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Lock className="w-5 h-5" aria-hidden="true" />
            )}
            {isReadyForDraft && isForeignerLimitValid
              ? "Submeter Plantel"
              : "Corrija os Erros"}
          </Button>
          <p className="text-center font-sans font-bold text-[10px] mt-3 uppercase tracking-widest text-muted-foreground">
            {isReadyForDraft && isForeignerLimitValid
              ? "Pronto para iniciar a roleta"
              : "Resolva as pendências vermelhas para habilitar"}
          </p>
        </CardFooter>
      </div>
    </Card>
  );
}
