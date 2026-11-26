"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Flag,
  Hand,
  Info,
  Lock,
  Shield,
  ShieldCheck,
  Star,
  Swords,
  User,
  Wallet,
} from "lucide-react";
import React from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardFooter,
  CardContent,
} from "@repo/ui/components/ui/card";
import { Button } from "@repo/ui/components/ui/button";
import { PositionCounts } from "./squad-structure";

interface RealTimeValidationProps {
  totalSelectedPlayers?: number;
  clubsCount?: number;
  positionCounts?: PositionCounts;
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

  const arePositionsValid = isGkValid && isDefValid && isMidValid && isFwdValid;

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
    <Card className="w-full col-span-2 h-screen flex flex-col shrink-0 sticky top-0 overflow-hidden bg-bento-card border-l border-border shadow-2xl rounded-none">
      <CardHeader className="border-b border-border/50 bg-card/30 p-4 flex flex-col gap-5 shrink-0">
        <div className="flex justify-between items-center">
          <CardTitle className="font-heading font-black text-xl tracking-tight uppercase text-foreground">
            Validação do Plantel
          </CardTitle>
          <ShieldCheck
            className={`w-6 h-6 transition-colors ${
              isReadyForDraft && isForeignerLimitValid
                ? "text-primary"
                : "text-destructive"
            }`}
          />
        </div>

        <div className="grid grid-cols-3 bg-card border border-border rounded-md overflow-hidden text-center divide-x divide-border shadow-sm">
          <div className="px-2 py-2 bg-background/50 flex flex-col items-center justify-center">
            <div className="text-[10px] font-heading font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5 mb-0.5">
              <Shield className="w-3 h-3" />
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
            <span className="w-2 h-2 rounded-full shadow-sm bg-quaternary"></span>
            Validação de Regras de Posição
          </h3>

          <div className="grid grid-cols-2 gap-3">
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
                  className={`w-3.5 h-3.5 ${isGkValid ? "text-pos-goalkeeper" : "text-destructive"}`}
                />
                <span
                  className={`text-[10px] tracking-widest uppercase font-bold ${isGkValid ? "text-pos-goalkeeper" : "text-destructive"}`}
                >
                  Goleiros
                </span>
              </div>
              <span
                className={`font-heading font-black text-2xl ${isGkValid ? "text-foreground" : "text-destructive animate-pulse"}`}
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
                  className={`w-3.5 h-3.5 ${isDefValid ? "text-pos-defender" : "text-destructive"}`}
                />
                <span
                  className={`text-[10px] tracking-widest uppercase font-bold ${isDefValid ? "text-pos-defender" : "text-destructive"}`}
                >
                  Defensores
                </span>
              </div>
              <span
                className={`font-heading font-black text-2xl ${isDefValid ? "text-foreground" : "text-destructive animate-pulse"}`}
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
                  className={`w-3.5 h-3.5 ${isMidValid ? "text-pos-midfielder" : "text-destructive"}`}
                />
                <span
                  className={`text-[10px] tracking-widest uppercase font-bold ${isMidValid ? "text-pos-midfielder" : "text-destructive"}`}
                >
                  Meio-Campo
                </span>
              </div>
              <span
                className={`font-heading font-black text-2xl ${isMidValid ? "text-foreground" : "text-destructive animate-pulse"}`}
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
                  className={`w-3.5 h-3.5 ${isFwdValid ? "text-pos-forward" : "text-destructive"}`}
                />
                <span
                  className={`text-[10px] tracking-widest uppercase font-bold ${isFwdValid ? "text-pos-forward" : "text-destructive"}`}
                >
                  Atacantes
                </span>
              </div>
              <span
                className={`font-heading font-black text-2xl ${isFwdValid ? "text-foreground" : "text-destructive animate-pulse"}`}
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
            <span className="w-2 h-2 rounded-full shadow-sm bg-secondary"></span>
            Checklist de Regras
          </h3>

          <div className="space-y-4">
            {!isReadyForDraft ? (
              // VERMELHO: Plantel Incompleto
              <div className="relative overflow-hidden bg-card/40 border border-border p-4 flex gap-3 items-start group">
                <div className="absolute top-0 left-0 w-1 h-full bg-destructive shadow-[0_0_12px_var(--destructive)]"></div>
                <div className="bg-destructive/10 p-2.5 rounded-lg border border-destructive/20 shrink-0">
                  <AlertTriangle className="w-5 h-5 text-destructive" />
                </div>
                <div className="flex-1">
                  <h4 className="font-heading text-[13px] font-black uppercase tracking-wide mb-1.5 text-destructive leading-tight">
                    Plantel Incompleto
                  </h4>
                  <p className="text-xs font-medium text-muted-foreground leading-relaxed">
                    Faltam{" "}
                    <strong className="text-destructive">
                      {missingPlayers} jogadores
                    </strong>
                    . O formato exige {requiredTotalForDraft} atletas.
                  </p>
                </div>
              </div>
            ) : (
              // VERDE: Capacidade Atingida
              <div className="relative overflow-hidden bg-card/40 border border-border p-4 flex gap-3 items-start group">
                <div className="absolute top-0 left-0 w-1 h-full bg-primary shadow-[0_0_12px_var(--primary)]"></div>
                <div className="bg-primary/10 p-2.5 rounded-lg border border-primary/20 shrink-0">
                  <CheckCircle2 className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1">
                  <h4 className="font-heading text-[13px] font-black uppercase tracking-wide mb-1.5 text-primary leading-tight">
                    Capacidade Atingida
                  </h4>
                  <p className="text-xs font-medium text-muted-foreground leading-relaxed">
                    A base possui o número mínimo de {requiredTotalForDraft}{" "}
                    jogadores necessários para sortear os elencos.
                  </p>
                </div>
              </div>
            )}

            {isReadyForDraft &&
              (surplusPlayers < 30 ? (
                // AMARELO: Alerta de baixo volume
                <div className="relative overflow-hidden bg-card/40 border border-border p-4 flex gap-3 items-start group">
                  <div className="absolute top-0 left-0 w-1 h-full bg-quaternary shadow-[0_0_12px_var(--quaternary)]"></div>
                  <div className="bg-quaternary/10 p-2.5 rounded-lg border border-quaternary/20 shrink-0">
                    <AlertTriangle className="w-5 h-5 text-quaternary" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-heading text-[13px] font-black uppercase tracking-wide mb-1.5 text-quaternary leading-tight">
                      Baixo Volume de Leilão
                    </h4>
                    <p className="text-xs font-medium text-muted-foreground leading-relaxed">
                      Apenas{" "}
                      <strong className="text-quaternary">
                        {surplusPlayers} jogadores
                      </strong>{" "}
                      irão a leilão. Recomendamos ao menos 30 excedentes para um
                      mercado mais dinâmico.
                    </p>
                  </div>
                </div>
              ) : (
                // AZUL: Informação confortável de mercado
                <div className="relative overflow-hidden bg-card/40 border border-border p-4 flex gap-3 items-start group">
                  <div className="absolute top-0 left-0 w-1 h-full bg-secondary shadow-[0_0_12px_var(--secondary)]"></div>
                  <div className="bg-secondary/10 p-2.5 rounded-lg border border-secondary/20 shrink-0">
                    <Info className="w-5 h-5 text-secondary" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-heading text-[13px] font-black uppercase tracking-wide mb-1.5 text-secondary leading-tight">
                      Draft & Mercado Livre
                    </h4>
                    <p className="text-xs font-medium text-muted-foreground leading-relaxed">
                      Sorteio de {requiredTotalForDraft} vagas garantido. Os{" "}
                      <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                        {surplusPlayers} excedentes
                      </strong>{" "}
                      irão movimentar o mercado.
                    </p>
                  </div>
                </div>
              ))}

            <div className="relative overflow-hidden bg-card/40 border border-border p-4 flex gap-3 items-start group">
              <div className="absolute top-0 left-0 w-1 h-full bg-primary shadow-[0_0_12px_var(--primary)]"></div>
              <div className="bg-primary/10 p-2.5 rounded-lg border border-primary/20 shrink-0">
                <Star className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1">
                <h4 className="font-heading text-[13px] font-black uppercase tracking-wide mb-1.5 text-primary leading-tight">
                  Restrição de Overall
                </h4>
                <p className="text-xs font-medium text-muted-foreground leading-relaxed">
                  Todos os jogadores da base selecionada respeitam o limite
                  máximo de overall (Máx: 85) permitido pela liga.
                </p>
              </div>
            </div>

            <div className="relative overflow-hidden bg-card/40 border border-border p-4 flex gap-3 items-start group">
              <div className="absolute top-0 left-0 w-1 h-full bg-destructive shadow-[0_0_12px_var(--destructive)]"></div>
              <div className="bg-destructive/10 p-2.5 rounded-lg border border-destructive/20 shrink-0">
                <Star className="w-5 h-5 text-destructive" />
              </div>
              <div className="flex-1">
                <h4 className="font-heading text-[13px] font-black uppercase tracking-wide mb-1.5 text-destructive leading-tight">
                  Estouro de Overall Detectado
                </h4>
                <p className="text-xs font-medium text-muted-foreground leading-relaxed">
                  Foram encontrados{" "}
                  <strong className="text-destructive">3 jogadores</strong> com
                  Overall acima do limite (85). Remova-os da base.
                </p>
              </div>
            </div>

            <div className="relative overflow-hidden bg-card/40 border border-border p-4 flex gap-3 items-start group">
              <div className="absolute top-0 left-0 w-1 h-full bg-destructive shadow-[0_0_12px_var(--destructive)]"></div>
              <div className="bg-destructive/10 p-2.5 rounded-lg border border-destructive/20 shrink-0">
                <User className="w-5 h-5 text-destructive" />
              </div>
              <div className="flex-1">
                <h4 className="font-heading text-[13px] font-black uppercase tracking-wide mb-1.5 text-destructive leading-tight">
                  Escassez de Posição Detectada
                </h4>
                <p className="text-xs font-medium text-muted-foreground leading-relaxed">
                  A base atual possui apenas 18 Goleiros (GK). O regulamento
                  exige no mínimo 20 para garantir 2 por time. Altere as regras
                  ou a base.
                </p>
              </div>
            </div>
          </div>
        </section>
      </CardContent>

      <div className="bg-card/50 border-t border-border mt-auto shrink-0">
        <CardFooter className="p-6 flex-col bg-transparent z-10 border-none">
          <Button
            disabled={!isReadyForDraft || !isForeignerLimitValid}
            className={`w-full h-12 font-heading font-bold text-sm uppercase tracking-widest flex items-center justify-center gap-2 transition-all duration-300 ${
              isReadyForDraft && isForeignerLimitValid
                ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:scale-[1.02] shadow-[0_0_15px_var(--primary)]"
                : "bg-muted text-muted-foreground opacity-60"
            }`}
          >
            {isReadyForDraft && isForeignerLimitValid ? (
              <ShieldCheck className="w-5 h-5" />
            ) : (
              <Lock className="w-5 h-5" />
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
