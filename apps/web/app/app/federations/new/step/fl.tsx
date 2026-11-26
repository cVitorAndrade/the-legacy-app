/**
 * CAMPOS FALTANTES — competition form
 * Adicionar estes blocos ao BasicInfoSection, nos pontos indicados nos comentários.
 *
 * Dependências já usadas no projeto (não precisam ser instaladas):
 *   lucide-react, @repo/ui/components/ui/*, cn
 *
 * Novas dependências de ícone utilizadas (já disponíveis no lucide-react):
 *   Palette, CalendarClock, CalendarDays, ClipboardCheck,
 *   Cpu, Shield, Clock, RotateCcw, AlertCircle, UserCheck,
 *   Zap, Trophy, Star, Link2
 */

// ─────────────────────────────────────────────────────────────────────────────
// 1. IDENTIDADE — Cor da competição  (inserir APÓS o campo "Sigla da Competição")
// ─────────────────────────────────────────────────────────────────────────────
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Minus,
  Palette,
  Plus,
  Shield,
  Trophy,
} from "lucide-react";
import { useState } from "react";

const PRESET_COLORS = [
  "#00fc40",
  "#3b82f6",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#f97316",
];

function CompetitionColorPicker() {
  const [color, setColor] = useState("#00fc40");
  const [showCustom, setShowCustom] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
        Cor da Competição
      </Label>

      <div className="flex flex-wrap items-center gap-2">
        {PRESET_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              setColor(c);
              setShowCustom(false);
            }}
            title={c}
            className={cn(
              "relative w-8 h-8 rounded-md border-2 transition-all duration-200 hover:scale-110 focus:outline-none",
              color === c
                ? "border-foreground scale-110 shadow-lg"
                : "border-transparent hover:border-border/60",
            )}
            style={{ backgroundColor: c }}
          >
            {color === c && (
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="w-2 h-2 rounded-full bg-background/80 shadow" />
              </span>
            )}
          </button>
        ))}

        {/* Custom color trigger */}
        <button
          type="button"
          onClick={() => setShowCustom((p) => !p)}
          className={cn(
            "w-8 h-8 rounded-md border-2 flex items-center justify-center transition-all duration-200 hover:scale-110",
            showCustom
              ? "border-primary bg-primary/10 text-primary"
              : "border-border/50 bg-muted/20 text-muted-foreground hover:border-border",
          )}
        >
          <Palette className="w-4 h-4" />
        </button>

        {/* Live preview swatch */}
        <div className="flex items-center gap-2 ml-2 border border-border/40 rounded-md px-3 py-1.5 bg-card/30">
          <div
            className="w-4 h-4 rounded-sm shadow-sm ring-1 ring-border/30"
            style={{ backgroundColor: color }}
          />
          <span className="font-mono text-xs font-bold text-muted-foreground uppercase">
            {color}
          </span>
        </div>
      </div>

      {showCustom && (
        <div className="flex items-center gap-3 animate-in fade-in slide-in-from-top-1 duration-150">
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="w-10 h-10 rounded-md border border-border/50 bg-transparent cursor-pointer p-0.5 [&::-webkit-color-swatch]:rounded [&::-webkit-color-swatch-wrapper]:p-0"
          />
          <Input
            className="bg-card font-mono text-sm w-32"
            value={color}
            onChange={(e) => {
              if (/^#[0-9A-Fa-f]{0,6}$/.test(e.target.value))
                setColor(e.target.value);
            }}
          />
          <p className="text-[10px] text-muted-foreground">
            Cor personalizada em hex
          </p>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. FORMATO DE DISPUTA — Geração do Calendário
//    (inserir APÓS a seção de Sistema de pontuação, ANTES dos toggles genéricos)
// ─────────────────────────────────────────────────────────────────────────────
import { CalendarDays, Cpu, ToggleLeft } from "lucide-react";

type CalendarMode = "auto" | "manual";

function CalendarGenerationSection() {
  const [calMode, setCalMode] = useState<CalendarMode>("auto");
  const [alternateHome, setAlternateHome] = useState(true);

  return (
    <div className="flex flex-col gap-3">
      <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
        Geração do Calendário
      </Label>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Automático */}
        <button
          type="button"
          onClick={() => setCalMode("auto")}
          className={cn(
            "relative group flex flex-col items-start text-left p-4 rounded-lg border transition-all duration-300 overflow-hidden cursor-pointer",
            calMode === "auto"
              ? "border-[#00fc40] bg-[#00fc40]/5 ring-1 ring-[#00fc40]/50 shadow-[0_0_15px_rgba(0,252,64,0.05)]"
              : "border-border/50 bg-card/30 hover:bg-muted/20 hover:border-border",
          )}
        >
          {calMode === "auto" && (
            <div className="absolute top-3 right-3 text-[#00fc40] animate-in fade-in zoom-in duration-200">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          )}
          <div className="flex items-center justify-center w-10 h-10 rounded-md bg-background border border-border/50 mb-4 group-hover:scale-105 transition-transform shrink-0">
            <Cpu
              className={cn(
                "w-5 h-5 transition-colors",
                calMode === "auto"
                  ? "text-[#00fc40]"
                  : "text-muted-foreground group-hover:text-foreground",
              )}
            />
          </div>
          <div className="flex flex-col gap-1.5 mb-4">
            <h4
              className={cn(
                "font-heading font-black text-sm uppercase tracking-wider transition-colors",
                calMode === "auto" ? "text-foreground" : "text-foreground/80",
              )}
            >
              Automático
            </h4>
            <p className="font-sans text-xs text-muted-foreground leading-relaxed">
              O sistema sorteia e distribui os confrontos entre as rodadas
              automaticamente.
            </p>
          </div>
        </button>

        {/* Manual */}
        <button
          type="button"
          onClick={() => setCalMode("manual")}
          className={cn(
            "relative group flex flex-col items-start text-left p-4 rounded-lg border transition-all duration-300 overflow-hidden cursor-pointer",
            calMode === "manual"
              ? "border-[#00fc40] bg-[#00fc40]/5 ring-1 ring-[#00fc40]/50 shadow-[0_0_15px_rgba(0,252,64,0.05)]"
              : "border-border/50 bg-card/30 hover:bg-muted/20 hover:border-border",
          )}
        >
          {calMode === "manual" && (
            <div className="absolute top-3 right-3 text-[#00fc40] animate-in fade-in zoom-in duration-200">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          )}
          <div className="flex items-center justify-center w-10 h-10 rounded-md bg-background border border-border/50 mb-4 group-hover:scale-105 transition-transform shrink-0">
            <CalendarDays
              className={cn(
                "w-5 h-5 transition-colors",
                calMode === "manual"
                  ? "text-[#00fc40]"
                  : "text-muted-foreground group-hover:text-foreground",
              )}
            />
          </div>
          <div className="flex flex-col gap-1.5 mb-4">
            <h4
              className={cn(
                "font-heading font-black text-sm uppercase tracking-wider transition-colors",
                calMode === "manual" ? "text-foreground" : "text-foreground/80",
              )}
            >
              Manual
            </h4>
            <p className="font-sans text-xs text-muted-foreground leading-relaxed">
              O admin define cada rodada manualmente, escolhendo confronto a
              confronto.
            </p>
          </div>
        </button>
      </div>

      {/* Opções condicionais — apenas se Automático */}
      {calMode === "auto" && (
        <div className="flex flex-col gap-3 mt-1 pl-1 border-l-2 border-[#00fc40]/30 animate-in fade-in slide-in-from-top-1 duration-150">
          <p className="text-[10px] font-bold text-[#00fc40]/70 uppercase tracking-widest ml-2">
            Opções do calendário automático
          </p>

          {/* Toggle: Alternar mando de campo */}
          <FieldLabel
            htmlFor="toggle-alternate-home"
            className="group relative block w-full cursor-pointer rounded-xl bg-card transition-all duration-300 hover:border-primary/30 hover:bg-accent/30 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5! border-none outline-none"
          >
            <div className="absolute top-0 left-0 w-0.5 h-full z-10 transition-all duration-300 bg-zinc-600 group-has-data-[state=checked]:bg-primary group-has-data-[state=checked]:shadow-[0_0_12px_var(--primary)]" />
            <Field
              orientation="horizontal"
              className="flex w-full items-center gap-4 outline-none"
            >
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background transition-colors duration-300 group-has-data-[state=checked]:border-primary/30 group-has-data-[state=checked]:bg-primary/10">
                <ToggleLeft className="size-5 text-muted-foreground transition-all duration-300 group-has-data-[state=checked]:text-primary" />
              </div>
              <FieldContent className="grid grow gap-1">
                <FieldTitle className="text-sm font-medium tracking-wide text-foreground">
                  Alternar Mando de Campo
                </FieldTitle>
                <FieldDescription className="text-xs text-muted-foreground">
                  Nenhum time joga duas rodadas consecutivas como mandante.
                </FieldDescription>
              </FieldContent>
              <Switch
                id="toggle-alternate-home"
                checked={alternateHome}
                onCheckedChange={setAlternateHome}
              />
            </Field>
          </FieldLabel>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. CRITÉRIOS DE DESEMPATE — Configuração do H2H
//    (inserir logo APÓS o Sortable de critérios)
// ─────────────────────────────────────────────────────────────────────────────
import { Swords } from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────────
// 4. ZONAS DE CLASSIFICAÇÃO — Campos adicionais para a Matriz de Movimentação
//    (inserir dentro do bloco "Matriz de Movimentação", após os dois inputs de
//     Acesso/Rebaixamento existentes mas ANTES do visual de posições)
// ─────────────────────────────────────────────────────────────────────────────
import { Star } from "lucide-react";

const DIVISIONS = ["Série A Elite", "Série A", "Série B", "Série C", "Série D"];

function ZonesExtendedSection() {
  const [promotionDest, setPromotionDest] = useState("Série A Elite");
  const [relegationDest, setRelegationDest] = useState("Série C");
  const [playoffCount, setPlayoffCount] = useState(0);
  const [maintenanceCount, setMaintenanceCount] = useState(0);
  const [cupZoneEnabled, setCupZoneEnabled] = useState(false);
  const [cupSlots, setCupSlots] = useState(3);

  return (
    <div className="flex flex-col gap-5 pt-4 border-t border-border/40">
      {/* Destinos editáveis */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Destino dos promovidos */}
        <div className="border bg-primary/2 border-primary/20 rounded-lg p-4 flex flex-col gap-3">
          <label className="font-bold text-primary flex items-center gap-1.5 uppercase text-xs tracking-widest font-heading">
            <ArrowUp className="w-4 h-4" />
            Destino dos Promovidos
          </label>
          <div className="relative">
            <select
              value={promotionDest}
              onChange={(e) => setPromotionDest(e.target.value)}
              className="w-full h-10 rounded-md border border-primary/40 bg-background px-3 pr-8 text-sm font-medium text-foreground appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary/40 transition-all"
            >
              {DIVISIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <ArrowDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-primary/60 pointer-events-none" />
          </div>
        </div>

        {/* Destino dos rebaixados */}
        <div className="bg-destructive/2 border border-destructive/20 rounded-lg p-4 flex flex-col gap-3">
          <label className="font-bold text-destructive flex items-center gap-1.5 uppercase text-xs tracking-widest font-heading">
            <ArrowDown className="w-4 h-4" />
            Destino dos Rebaixados
          </label>
          <div className="relative">
            <select
              value={relegationDest}
              onChange={(e) => setRelegationDest(e.target.value)}
              className="w-full h-10 rounded-md border border-destructive/40 bg-background px-3 pr-8 text-sm font-medium text-foreground appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-destructive/40 transition-all"
            >
              {DIVISIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <ArrowDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-destructive/60 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Playoff de Acesso */}
      <div className="bg-secondary/5 border border-secondary/20 rounded-lg p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <label className="font-bold text-secondary flex items-center gap-1.5 uppercase text-xs tracking-widest font-heading">
            <Swords className="w-4 h-4" />
            Zona de Playoff de Acesso
          </label>
          <span className="text-[10px] font-bold text-secondary/60 uppercase tracking-widest">
            Repescagem
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Times no Playoff
            </Label>
            <div className="flex flex-1 items-center h-10 rounded-md border border-secondary/40 text-secondary bg-background focus-within:ring-1 focus-within:ring-secondary/40 transition-all">
              <button
                type="button"
                onClick={() => setPlayoffCount(Math.max(0, playoffCount - 1))}
                className="flex items-center justify-center h-full px-3 hover:bg-secondary/10 rounded-l-md transition-colors"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-full text-center font-medium text-sm">
                {playoffCount}
              </span>
              <button
                type="button"
                onClick={() => setPlayoffCount(playoffCount + 1)}
                className="flex items-center justify-center h-full px-3 hover:bg-secondary/10 rounded-r-md transition-colors"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Contra quem (divisão)
            </Label>
            <div className="relative">
              <select className="w-full h-10 rounded-md border border-secondary/40 bg-background px-3 pr-8 text-sm font-medium text-foreground appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-secondary/40 transition-all">
                <option>Zona de manutenção da Série A</option>
                <option>Zona de rebaixamento da Série A</option>
                {DIVISIONS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
              <ArrowDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary/60 pointer-events-none" />
            </div>
          </div>
        </div>

        {playoffCount === 0 && (
          <p className="text-[11px] text-muted-foreground italic">
            Valor 0 = sem zona de playoff nesta divisão.
          </p>
        )}
      </div>

      {/* Zona de Manutenção */}
      <div className="bg-muted/10 border border-border/40 rounded-lg p-4 flex flex-col gap-3">
        <label className="font-bold text-muted-foreground flex items-center gap-1.5 uppercase text-xs tracking-widest font-heading">
          <Shield className="w-4 h-4" />
          Zona de Manutenção (Playoff de Permanência)
        </label>
        <div className="flex flex-1 items-center h-10 rounded-md border border-border/40 text-foreground bg-background focus-within:ring-1 focus-within:ring-border/60 transition-all max-w-[200px]">
          <button
            type="button"
            onClick={() =>
              setMaintenanceCount(Math.max(0, maintenanceCount - 1))
            }
            className="flex items-center justify-center h-full px-3 hover:bg-muted/20 rounded-l-md transition-colors"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-full text-center font-medium text-sm">
            {maintenanceCount}
          </span>
          <button
            type="button"
            onClick={() => setMaintenanceCount(maintenanceCount + 1)}
            className="flex items-center justify-center h-full px-3 hover:bg-muted/20 rounded-r-md transition-colors"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Times que disputam playoff para garantir permanência na divisão. 0 =
          nenhuma zona de manutenção.
        </p>
      </div>

      {/* Zona de Copa */}
      <FieldLabel
        htmlFor="toggle-cup-zone"
        className="group relative block w-full cursor-pointer rounded-xl bg-card transition-all duration-300 hover:border-primary/30 hover:bg-accent/30 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5! border-none outline-none"
      >
        <div className="absolute top-0 left-0 w-0.5 h-full z-10 transition-all duration-300 bg-zinc-600 group-has-data-[state=checked]:bg-primary group-has-data-[state=checked]:shadow-[0_0_12px_var(--primary)]" />
        <Field
          orientation="horizontal"
          className="flex w-full items-center gap-4 outline-none"
        >
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background transition-colors duration-300 group-has-data-[state=checked]:border-primary/30 group-has-data-[state=checked]:bg-primary/10">
            <Trophy className="size-5 text-muted-foreground transition-all duration-300 group-has-data-[state=checked]:text-primary" />
          </div>
          <FieldContent className="grid grow gap-1">
            <FieldTitle className="text-sm font-medium tracking-wide text-foreground">
              Zona Classificatória para Copa
            </FieldTitle>
            <FieldDescription className="text-xs text-muted-foreground">
              Posições que garantem vaga direta em uma copa da federação.
            </FieldDescription>
          </FieldContent>
          <Switch
            id="toggle-cup-zone"
            checked={cupZoneEnabled}
            onCheckedChange={setCupZoneEnabled}
          />
        </Field>
      </FieldLabel>

      {cupZoneEnabled && (
        <div className="flex flex-col gap-4 pl-4 border-l-2 border-primary/30 animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                Qual Copa
              </Label>
              <div className="relative">
                <select className="w-full h-10 rounded-md border border-primary/40 bg-background px-3 pr-8 text-sm font-medium text-foreground appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary/40 transition-all">
                  <option>Copa Nacional</option>
                  <option>Copa da Liga</option>
                  <option>Copa Libertadores</option>
                </select>
                <ArrowDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-primary/60 pointer-events-none" />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                Vagas Garantidas
              </Label>
              <div className="flex flex-1 items-center h-10 rounded-md border border-primary/40 text-primary bg-background focus-within:ring-1 focus-within:ring-primary/40 transition-all">
                <button
                  type="button"
                  onClick={() => setCupSlots(Math.max(1, cupSlots - 1))}
                  className="flex items-center justify-center h-full px-3 hover:bg-primary/10 rounded-l-md transition-colors"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-full text-center font-medium text-sm">
                  {cupSlots}
                </span>
                <button
                  type="button"
                  onClick={() => setCupSlots(cupSlots + 1)}
                  className="flex items-center justify-center h-full px-3 hover:bg-primary/10 rounded-r-md transition-colors"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. SEÇÃO NOVA — Calendário e Prazos
//    (nova <div> após o bloco da Matriz de Movimentação)
// ─────────────────────────────────────────────────────────────────────────────
import {
  CalendarClock,
  Clock,
  AlertCircle,
  Bell,
  RefreshCcw,
} from "lucide-react";

type StartTrigger = "date" | "after_round" | "after_competition" | "manual";
type RoundDateModel = "manual" | "fixed" | "recurrent" | "none";
type ExpireAction = "notify" | "wo" | "extend" | "not_played";

const WEEKDAYS = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
];

function CalendarAndDeadlinesSection() {
  const [startTrigger, setStartTrigger] = useState<StartTrigger>("date");
  const [roundModel, setRoundModel] = useState<RoundDateModel>("recurrent");
  const [expireAction, setExpireAction] = useState<ExpireAction>("notify");
  const [earlyWarning, setEarlyWarning] = useState(true);
  const [autoOpen, setAutoOpen] = useState(false);
  const [roundDuration, setRoundDuration] = useState(7);
  const [deadline, setDeadline] = useState(72);

  const triggerOptions: {
    value: StartTrigger;
    label: string;
    description: string;
  }[] = [
    {
      value: "date",
      label: "Data Específica",
      description: "Começa em uma data e hora definidas.",
    },
    {
      value: "after_round",
      label: "Após Rodada X",
      description: "Inicia após uma rodada de outra competição.",
    },
    {
      value: "after_competition",
      label: "Após Encerramento",
      description: "Começa quando outra competição encerrar.",
    },
    {
      value: "manual",
      label: "Manual",
      description: "Admin ativa o início manualmente.",
    },
  ];

  const roundModelOptions: {
    value: RoundDateModel;
    label: string;
    description: string;
  }[] = [
    {
      value: "manual",
      label: "Manual por Rodada",
      description: "Admin define as datas de cada rodada individualmente.",
    },
    {
      value: "fixed",
      label: "Data Fixa",
      description: "Todas as rodadas têm a mesma duração fixa.",
    },
    {
      value: "recurrent",
      label: "Recorrente Automático",
      description: "O sistema avança as datas automaticamente.",
    },
    {
      value: "none",
      label: "Sem Datas",
      description: "A liga não usa controle de datas.",
    },
  ];

  const expireOptions: {
    value: ExpireAction;
    label: string;
    description: string;
  }[] = [
    {
      value: "notify",
      label: "Notificar Admin",
      description: "O admin recebe alerta e decide o que fazer.",
    },
    {
      value: "wo",
      label: "W.O. Automático",
      description: "Jogo encerrado como W.O. para o adversário.",
    },
    {
      value: "extend",
      label: "Extensão Automática",
      description: "Prazo prorrogado automaticamente por X horas.",
    },
    {
      value: "not_played",
      label: "Não Realizada",
      description: "Jogo marcado como não realizado.",
    },
  ];

  return (
    <div className="bg-muted/10 border border-border/50 rounded-lg p-4 space-y-5">
      <div className="border-b border-border/40 pb-2">
        <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
          <CalendarClock className="w-5 h-5 text-primary" />
          Calendário e Prazos
        </h3>
      </div>

      {/* Gatilho de início */}
      <div className="flex flex-col gap-3">
        <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
          Gatilho de Início
        </Label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {triggerOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStartTrigger(opt.value)}
              className={cn(
                "relative flex flex-col items-start text-left p-3 rounded-lg border transition-all duration-200 cursor-pointer",
                startTrigger === opt.value
                  ? "border-[#00fc40] bg-[#00fc40]/5 ring-1 ring-[#00fc40]/40"
                  : "border-border/50 bg-card/30 hover:bg-muted/20 hover:border-border",
              )}
            >
              {startTrigger === opt.value && (
                <div className="absolute top-2 right-2 text-[#00fc40]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
              )}
              <span
                className={cn(
                  "font-heading font-black text-[11px] uppercase tracking-wider mb-1",
                  startTrigger === opt.value
                    ? "text-foreground"
                    : "text-foreground/70",
                )}
              >
                {opt.label}
              </span>
              <span className="text-[10px] text-muted-foreground leading-relaxed">
                {opt.description}
              </span>
            </button>
          ))}
        </div>

        {/* Condicional: Data específica */}
        {startTrigger === "date" && (
          <div className="pl-4 border-l-2 border-[#00fc40]/30 animate-in fade-in slide-in-from-top-1 duration-150">
            <div className="flex flex-col gap-2">
              <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                Data e hora de início
              </Label>
              <Input
                type="datetime-local"
                className="bg-card max-w-xs font-mono text-sm"
              />
            </div>
          </div>
        )}

        {/* Condicional: Após rodada X */}
        {startTrigger === "after_round" && (
          <div className="pl-4 border-l-2 border-[#00fc40]/30 animate-in fade-in slide-in-from-top-1 duration-150">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Competição de referência
                </Label>
                <div className="relative">
                  <select className="w-full h-10 rounded-md border border-border/50 bg-background px-3 pr-8 text-sm font-medium text-foreground appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary/40 transition-all">
                    <option>Série A Elite</option>
                    <option>Copa Nacional</option>
                  </select>
                  <ArrowDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Rodada gatilho
                </Label>
                <Input type="number" defaultValue="5" className="bg-card" />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modelo de datas das rodadas */}
      <div className="flex flex-col gap-3">
        <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
          Modelo de Datas das Rodadas
        </Label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {roundModelOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setRoundModel(opt.value)}
              className={cn(
                "relative flex flex-col items-start text-left p-3 rounded-lg border transition-all duration-200 cursor-pointer",
                roundModel === opt.value
                  ? "border-[#00fc40] bg-[#00fc40]/5 ring-1 ring-[#00fc40]/40"
                  : "border-border/50 bg-card/30 hover:bg-muted/20 hover:border-border",
              )}
            >
              {roundModel === opt.value && (
                <div className="absolute top-2 right-2 text-[#00fc40]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
              )}
              <span
                className={cn(
                  "font-heading font-black text-[11px] uppercase tracking-wider mb-1",
                  roundModel === opt.value
                    ? "text-foreground"
                    : "text-foreground/70",
                )}
              >
                {opt.label}
              </span>
              <span className="text-[10px] text-muted-foreground leading-relaxed">
                {opt.description}
              </span>
            </button>
          ))}
        </div>

        {/* Condicional: Recorrente */}
        {roundModel === "recurrent" && (
          <div className="pl-4 border-l-2 border-[#00fc40]/30 animate-in fade-in slide-in-from-top-1 duration-150">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Duração de cada rodada (dias)
                </Label>
                <div className="flex flex-1 items-center h-10 rounded-md border border-primary/40 text-primary bg-background focus-within:ring-1 focus-within:ring-primary/40 transition-all">
                  <button
                    type="button"
                    onClick={() =>
                      setRoundDuration(Math.max(1, roundDuration - 1))
                    }
                    className="flex items-center justify-center h-full px-3 hover:bg-primary/10 rounded-l-md transition-colors"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-full text-center font-medium text-sm">
                    {roundDuration}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRoundDuration(roundDuration + 1)}
                    className="flex items-center justify-center h-full px-3 hover:bg-primary/10 rounded-r-md transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Dia de abertura da rodada
                </Label>
                <div className="relative">
                  <select className="w-full h-10 rounded-md border border-primary/40 bg-background px-3 pr-8 text-sm font-medium text-foreground appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary/40 transition-all">
                    {WEEKDAYS.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                  <ArrowDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-primary/60 pointer-events-none" />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Prazo para registrar resultado */}
      <div className="flex flex-col gap-2">
        <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-primary" />
          Prazo para Registrar Resultado (horas)
        </Label>
        <div className="flex flex-1 items-center h-10 rounded-md border border-primary/40 text-primary bg-background focus-within:ring-1 focus-within:ring-primary/40 transition-all max-w-xs">
          <button
            type="button"
            onClick={() => setDeadline(Math.max(1, deadline - 1))}
            className="flex items-center justify-center h-full px-3 hover:bg-primary/10 rounded-l-md transition-colors"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-full text-center font-medium text-sm">
            {deadline}h
          </span>
          <button
            type="button"
            onClick={() => setDeadline(deadline + 1)}
            className="flex items-center justify-center h-full px-3 hover:bg-primary/10 rounded-r-md transition-colors"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Após a abertura da rodada, os membros têm esse tempo para registrar o
          resultado.
        </p>
      </div>

      {/* Ação ao expirar */}
      <div className="flex flex-col gap-3">
        <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 text-primary" />
          Ação ao Expirar o Prazo
        </Label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {expireOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setExpireAction(opt.value)}
              className={cn(
                "relative flex flex-col items-start text-left p-3 rounded-lg border transition-all duration-200 cursor-pointer",
                expireAction === opt.value
                  ? "border-[#00fc40] bg-[#00fc40]/5 ring-1 ring-[#00fc40]/40"
                  : "border-border/50 bg-card/30 hover:bg-muted/20 hover:border-border",
              )}
            >
              {expireAction === opt.value && (
                <div className="absolute top-2 right-2 text-[#00fc40]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
              )}
              <span
                className={cn(
                  "font-heading font-black text-[11px] uppercase tracking-wider mb-1",
                  expireAction === opt.value
                    ? "text-foreground"
                    : "text-foreground/70",
                )}
              >
                {opt.label}
              </span>
              <span className="text-[10px] text-muted-foreground leading-relaxed">
                {opt.description}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Toggles finais */}
      <FieldGroup className="w-full gap-3">
        <FieldLabel
          htmlFor="toggle-early-warning"
          className="group relative block w-full cursor-pointer rounded-xl bg-card transition-all duration-300 hover:border-primary/30 hover:bg-accent/30 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5! border-none outline-none"
        >
          <div className="absolute top-0 left-0 w-0.5 h-full z-10 transition-all duration-300 bg-zinc-600 group-has-data-[state=checked]:bg-primary group-has-data-[state=checked]:shadow-[0_0_12px_var(--primary)]" />
          <Field
            orientation="horizontal"
            className="flex w-full items-center gap-4 outline-none"
          >
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background transition-colors duration-300 group-has-data-[state=checked]:border-primary/30 group-has-data-[state=checked]:bg-primary/10">
              <Bell className="size-5 text-muted-foreground transition-all duration-300 group-has-data-[state=checked]:text-primary" />
            </div>
            <FieldContent className="grid grow gap-1">
              <FieldTitle className="text-sm font-medium tracking-wide text-foreground">
                Aviso Antecipado de Prazo
              </FieldTitle>
              <FieldDescription className="text-xs text-muted-foreground">
                Notifica os dois membros X horas antes de o prazo expirar.
              </FieldDescription>
            </FieldContent>
            <Switch
              id="toggle-early-warning"
              checked={earlyWarning}
              onCheckedChange={setEarlyWarning}
            />
          </Field>
        </FieldLabel>

        <FieldLabel
          htmlFor="toggle-auto-open"
          className="group relative block w-full cursor-pointer rounded-xl bg-card transition-all duration-300 hover:border-primary/30 hover:bg-accent/30 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5! border-none outline-none"
        >
          <div className="absolute top-0 left-0 w-0.5 h-full z-10 transition-all duration-300 bg-zinc-600 group-has-data-[state=checked]:bg-primary group-has-data-[state=checked]:shadow-[0_0_12px_var(--primary)]" />
          <Field
            orientation="horizontal"
            className="flex w-full items-center gap-4 outline-none"
          >
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background transition-colors duration-300 group-has-data-[state=checked]:border-primary/30 group-has-data-[state=checked]:bg-primary/10">
              <RefreshCcw className="size-5 text-muted-foreground transition-all duration-300 group-has-data-[state=checked]:text-primary" />
            </div>
            <FieldContent className="grid grow gap-1">
              <FieldTitle className="text-sm font-medium tracking-wide text-foreground">
                Abrir Próxima Rodada Automaticamente
              </FieldTitle>
              <FieldDescription className="text-xs text-muted-foreground">
                Ao fechar esta rodada, o sistema já abre a próxima
                automaticamente.
              </FieldDescription>
            </FieldContent>
            <Switch
              id="toggle-auto-open"
              checked={autoOpen}
              onCheckedChange={setAutoOpen}
            />
          </Field>
        </FieldLabel>
      </FieldGroup>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. SEÇÃO NOVA — Registro e Aprovação
//    (nova <div> após CalendarAndDeadlinesSection)
// ─────────────────────────────────────────────────────────────────────────────
import { UserCheck, ClipboardCheck, ShieldCheck } from "lucide-react";
import { Label } from "@repo/ui/components/ui/label";
import { cn } from "@repo/ui/lib/utils";
import { Input } from "@repo/ui/components/ui/input";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@repo/ui/components/ui/field";
import { Switch } from "@repo/ui/components/ui/switch";

type RegisterMode = "any" | "winner" | "admin";
type ApprovalMode = "manual" | "auto_timed" | "auto_immediate";

function RegistrationAndApprovalSection() {
  const [inheritFederation, setInheritFederation] = useState(true);
  const [registerMode, setRegisterMode] = useState<RegisterMode>("any");
  const [autoConfirm, setAutoConfirm] = useState(true);
  const [approvalMode, setApprovalMode] = useState<ApprovalMode>("auto_timed");

  const registerOptions: {
    value: RegisterMode;
    label: string;
    description: string;
  }[] = [
    {
      value: "any",
      label: "Qualquer Membro",
      description: "Ambos os times podem registrar.",
    },
    {
      value: "winner",
      label: "Só o Vencedor",
      description: "Apenas o time que ganhou registra.",
    },
    {
      value: "admin",
      label: "Só o Admin",
      description: "Apenas admins podem inserir resultados.",
    },
  ];

  const approvalOptions: {
    value: ApprovalMode;
    label: string;
    description: string;
  }[] = [
    {
      value: "manual",
      label: "Sempre Manual",
      description: "Admin valida cada resultado.",
    },
    {
      value: "auto_timed",
      label: "Auto após X horas",
      description: "Aprovado automaticamente se não contestado.",
    },
    {
      value: "auto_immediate",
      label: "Automático Imediato",
      description: "Resultado confirmado na hora do registro.",
    },
  ];

  return (
    <div className="bg-muted/10 border border-border/50 rounded-lg p-4 space-y-5">
      <div className="border-b border-border/40 pb-2">
        <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
          <ClipboardCheck className="w-5 h-5 text-primary" />
          Registro e Aprovação
        </h3>
      </div>

      {/* Toggle: Herdar da federação */}
      <FieldLabel
        htmlFor="toggle-inherit"
        className="group relative block w-full cursor-pointer rounded-xl bg-card transition-all duration-300 hover:border-primary/30 hover:bg-accent/30 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5! border-none outline-none"
      >
        <div className="absolute top-0 left-0 w-0.5 h-full z-10 transition-all duration-300 bg-zinc-600 group-has-data-[state=checked]:bg-primary group-has-data-[state=checked]:shadow-[0_0_12px_var(--primary)]" />
        <Field
          orientation="horizontal"
          className="flex w-full items-center gap-4 outline-none"
        >
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background transition-colors duration-300 group-has-data-[state=checked]:border-primary/30 group-has-data-[state=checked]:bg-primary/10">
            <ShieldCheck className="size-5 text-muted-foreground transition-all duration-300 group-has-data-[state=checked]:text-primary" />
          </div>
          <FieldContent className="grid grow gap-1">
            <FieldTitle className="text-sm font-medium tracking-wide text-foreground">
              Herdar Regras Gerais da Federação
            </FieldTitle>
            <FieldDescription className="text-xs text-muted-foreground">
              Liga usa as regras de registro configuradas para toda a federação.
              Desative para configurar regras específicas desta competição.
            </FieldDescription>
          </FieldContent>
          <Switch
            id="toggle-inherit"
            checked={inheritFederation}
            onCheckedChange={setInheritFederation}
          />
        </Field>
      </FieldLabel>

      {/* Override: configuração específica */}
      {!inheritFederation && (
        <div className="flex flex-col gap-5 pl-4 border-l-2 border-border/40 animate-in fade-in slide-in-from-top-1 duration-150">
          {/* Quem pode registrar */}
          <div className="flex flex-col gap-3">
            <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-primary" />
              Quem Pode Registrar Resultado
            </Label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {registerOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRegisterMode(opt.value)}
                  className={cn(
                    "relative flex flex-col items-start text-left p-3 rounded-lg border transition-all duration-200 cursor-pointer",
                    registerMode === opt.value
                      ? "border-[#00fc40] bg-[#00fc40]/5 ring-1 ring-[#00fc40]/40"
                      : "border-border/50 bg-card/30 hover:bg-muted/20 hover:border-border",
                  )}
                >
                  {registerMode === opt.value && (
                    <div className="absolute top-2 right-2 text-[#00fc40]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </div>
                  )}
                  <span
                    className={cn(
                      "font-heading font-black text-[11px] uppercase tracking-wider mb-1",
                      registerMode === opt.value
                        ? "text-foreground"
                        : "text-foreground/70",
                    )}
                  >
                    {opt.label}
                  </span>
                  <span className="text-[10px] text-muted-foreground leading-relaxed">
                    {opt.description}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Auto-confirmar */}
          <FieldLabel
            htmlFor="toggle-auto-confirm"
            className="group relative block w-full cursor-pointer rounded-xl bg-card transition-all duration-300 hover:border-primary/30 hover:bg-accent/30 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5! border-none outline-none"
          >
            <div className="absolute top-0 left-0 w-0.5 h-full z-10 transition-all duration-300 bg-zinc-600 group-has-data-[state=checked]:bg-primary group-has-data-[state=checked]:shadow-[0_0_12px_var(--primary)]" />
            <Field
              orientation="horizontal"
              className="flex w-full items-center gap-4 outline-none"
            >
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background transition-colors duration-300 group-has-data-[state=checked]:border-primary/30 group-has-data-[state=checked]:bg-primary/10">
                <CheckCircle2 className="size-5 text-muted-foreground transition-all duration-300 group-has-data-[state=checked]:text-primary" />
              </div>
              <FieldContent className="grid grow gap-1">
                <FieldTitle className="text-sm font-medium tracking-wide text-foreground">
                  Auto-Confirmar se Ambos Registrarem Igual
                </FieldTitle>
                <FieldDescription className="text-xs text-muted-foreground">
                  Se os dois times registrarem o mesmo placar, o resultado é
                  confirmado automaticamente.
                </FieldDescription>
              </FieldContent>
              <Switch
                id="toggle-auto-confirm"
                checked={autoConfirm}
                onCheckedChange={setAutoConfirm}
              />
            </Field>
          </FieldLabel>

          {/* Modo de aprovação */}
          <div className="flex flex-col gap-3">
            <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Modo de Aprovação
            </Label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {approvalOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setApprovalMode(opt.value)}
                  className={cn(
                    "relative flex flex-col items-start text-left p-3 rounded-lg border transition-all duration-200 cursor-pointer",
                    approvalMode === opt.value
                      ? "border-[#00fc40] bg-[#00fc40]/5 ring-1 ring-[#00fc40]/40"
                      : "border-border/50 bg-card/30 hover:bg-muted/20 hover:border-border",
                  )}
                >
                  {approvalMode === opt.value && (
                    <div className="absolute top-2 right-2 text-[#00fc40]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </div>
                  )}
                  <span
                    className={cn(
                      "font-heading font-black text-[11px] uppercase tracking-wider mb-1",
                      approvalMode === opt.value
                        ? "text-foreground"
                        : "text-foreground/70",
                    )}
                  >
                    {opt.label}
                  </span>
                  <span className="text-[10px] text-muted-foreground leading-relaxed">
                    {opt.description}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// EXPORT: mapa de onde inserir cada peça no BasicInfoSection original
// ─────────────────────────────────────────────────────────────────────────────
export {
  CompetitionColorPicker, // → Seção "Identidade": após "Sigla da Competição"
  CalendarGenerationSection, // → Seção "Formato de Disputa": após sistema de pontuação
  ZonesExtendedSection, // → Seção "Matriz de Movimentação": logo antes do visual de posições
  CalendarAndDeadlinesSection, // → Nova seção após o bloco da Matriz
  RegistrationAndApprovalSection, // → Nova seção após CalendarAndDeadlinesSection
};
