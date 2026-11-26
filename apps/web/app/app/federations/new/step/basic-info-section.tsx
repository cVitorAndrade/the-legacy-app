import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import {
  Sortable,
  SortableContent,
  SortableItem,
  SortableOverlay,
} from "@repo/ui/components/ui/sortable";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@repo/ui/components/ui/tooltip";
import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  Award,
  Bell,
  CalendarRange,
  GripVertical,
  Medal,
  Minus,
  Plus,
  RefreshCcw,
  Scale,
  SlidersHorizontal,
  Smartphone,
  Swords,
  Trophy,
} from "lucide-react";
import { useState } from "react";

import { ArrowRight, ArrowLeftRight, CheckCircle2 } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@repo/ui/components/ui/field";
import { Switch } from "@repo/ui/components/ui/switch";
import {
  CalendarAndDeadlinesSection,
  CalendarGenerationSection,
  CompetitionColorPicker,
  RegistrationAndApprovalSection,
  ZonesExtendedSection,
} from "./fl";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";

type MatchFormat = "single" | "round_trip";

const INITIAL_TIEBREAKERS = [
  {
    id: "wins",
    title: "Maior nº de Vitórias",
    description: "Prioriza a equipe com mais partidas vencidas no campeonato.",
  },
  {
    id: "goal_diff",
    title: "Saldo de Gols",
    description: "Diferença entre gols marcados e gols sofridos.",
  },
  {
    id: "goals_pro",
    title: "Gols Pró (Marcados)",
    description: "Total de gols marcados pela equipe.",
  },
  {
    id: "head_to_head",
    title: "Confronto Direto",
    description: "Resultados dos jogos entre as equipes empatadas.",
  },
  {
    id: "goals_against",
    title: "Menor nº de Gols Sofridos",
    description:
      "Prioriza a equipe que sofreu o menor número de gols na competição.",
  },
  {
    id: "yellow_cards",
    title: "Menor nº de Cartões Amarelos",
    description:
      "Prioriza a equipe com o menor número de cartões amarelos recebidos.",
  },
  {
    id: "red_cards",
    title: "Menor nº de Cartões Vermelhos",
    description:
      "Prioriza a equipe com o menor número de cartões vermelhos recebidos.",
  },
  {
    id: "draw",
    title: "Sorteio",
    description:
      "Último critério de desempate, realizado por sorteio quando todos os outros critérios permanecem iguais.",
  },
];

export function BasicInfoSection() {
  const [checked, setChecked] = useState<boolean>(true);

  const [criteria, setCriteria] = useState(INITIAL_TIEBREAKERS);
  const [format, setFormat] = useState<MatchFormat>("round_trip");

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="bg-muted/10 border border-border/50 rounded-lg p-4 space-y-5">
        <div className="border-b border-border/40 pb-2">
          <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
            <SlidersHorizontal className="w-5 h-5 text-primary" />
            Identidade
          </h3>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-3">
            <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Nome da competição
            </Label>
            <Input className="bg-card" />
          </div>

          <div className="flex flex-col gap-3">
            <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Sigla da Competição
            </Label>
            <Input className="bg-card" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-3">
            <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Quantidade de Clubes Participantes
            </Label>

            <div className="flex flex-1 items-center h-10 rounded-md border border-primary/40 text-primary bg-background ring-offset-background focus-within:ring-1 focus-within:ring-primary/40 focus-within:ring-offset-2 transition-all shadow shadow-primary/6">
              <Button
                type="button"
                variant={"outline"}
                className="flex items-center justify-center h-full hover:bg-primary/10 rounded-l-md transition-colors size-12 rounded-r-none"
              >
                <Minus className="h-4 w-4" />
              </Button>
              <Input
                className="w-full h-12 bg-transparent text-center font-medium focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus-visible:ring-0 rounded-none"
                type="number"
                defaultValue="3"
              />
              <Button
                type="button"
                variant={"outline"}
                className="flex items-center justify-center h-full hover:bg-primary/10 rounded-r-md transition-colors size-12 rounded-l-none"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        <CompetitionColorPicker />
      </div>

      <div className="bg-muted/10 border border-border/50 rounded-lg p-4 space-y-5">
        <div className="border-b border-border/40 pb-2">
          <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
            <Scale className="w-5 h-5 text-primary" />
            Formato de Disputa
          </h3>
        </div>

        <CalendarGenerationSection />

        <div className="flex flex-col gap-3">
          <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
            Nome da competição
          </Label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setFormat("single")}
              className={cn(
                "relative group flex flex-col items-start text-left p-4 rounded-lg border transition-all duration-300 overflow-hidden cursor-pointer",
                format === "single"
                  ? "border-primary bg-primary/5 ring-1 ring-primary/50 shadow"
                  : "border-border/50 bg-card/30 hover:bg-muted/20 hover:border-border",
              )}
            >
              {format === "single" && (
                <div className="absolute top-3 right-3 text-primary animate-in fade-in zoom-in duration-200">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              )}

              <div className="flex items-center justify-center w-10 h-10 rounded-md bg-background border border-border/50 mb-4 group-hover:scale-105 transition-transform shrink-0">
                <ArrowRight
                  className={cn(
                    "w-5 h-5 transition-colors",
                    format === "single"
                      ? "text-primary"
                      : "text-muted-foreground group-hover:text-foreground",
                  )}
                />
              </div>

              <div className="flex flex-col gap-1.5 mb-4">
                <h4
                  className={cn(
                    "font-heading font-black text-sm uppercase tracking-wider transition-colors",
                    format === "single"
                      ? "text-foreground"
                      : "text-foreground/80 group-hover:text-foreground",
                  )}
                >
                  Turno Único (Ida)
                </h4>
                <p className="font-sans text-xs text-muted-foreground leading-relaxed">
                  As equipes se enfrentam apenas uma vez no campeonato. Cada
                  time fará metade dos jogos em casa e metade fora.
                </p>
              </div>

              <div className="mt-auto pt-4 border-t border-border/40 w-full flex items-center justify-between">
                <span className="font-sans text-[10px] text-muted-foreground font-bold uppercase tracking-widest">
                  Volume de Jogos
                </span>
                <span
                  className={cn(
                    "font-heading text-xs font-bold px-2 py-0.5 rounded-sm border",
                    format === "single"
                      ? "bg-background text-primary border-primary/30"
                      : "bg-muted/50 text-muted-foreground border-border/50",
                  )}
                >
                  1x por Confronto
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFormat("round_trip")}
              className={cn(
                "relative group flex flex-col items-start text-left p-4 rounded-lg border transition-all duration-300 overflow-hidden cursor-pointer",
                format === "round_trip"
                  ? "border-primary bg-primary/5 ring-1 ring-primary/50 shadow"
                  : "border-border/50 bg-card/30 hover:bg-muted/20 hover:border-border",
              )}
            >
              {format === "round_trip" && (
                <div className="absolute top-3 right-3 text-primary animate-in fade-in zoom-in duration-200">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              )}

              <div className="flex items-center justify-center w-10 h-10 rounded-md bg-background border border-border/50 mb-4 group-hover:scale-105 transition-transform shrink-0">
                <ArrowLeftRight
                  className={cn(
                    "w-5 h-5 transition-colors",
                    format === "round_trip"
                      ? "text-primary"
                      : "text-muted-foreground group-hover:text-foreground",
                  )}
                />
              </div>

              <div className="flex flex-col gap-1.5 mb-4">
                <h4
                  className={cn(
                    "font-heading font-black text-sm uppercase tracking-wider transition-colors",
                    format === "round_trip"
                      ? "text-foreground"
                      : "text-foreground/80 group-hover:text-foreground",
                  )}
                >
                  Turno e Returno (Ida e Volta)
                </h4>
                <p className="font-sans text-xs text-muted-foreground leading-relaxed">
                  Formato clássico. As equipes se enfrentam duas vezes durante a
                  liga, garantindo um jogo como mandante e outro como visitante.
                </p>
              </div>

              <div className="mt-auto pt-4 border-t border-border/40 w-full flex items-center justify-between">
                <span className="font-sans text-[10px] text-muted-foreground font-bold uppercase tracking-widest">
                  Volume de Jogos
                </span>
                <span
                  className={cn(
                    "font-heading text-xs font-bold px-2 py-0.5 rounded-sm border",
                    format === "round_trip"
                      ? "bg-background text-primary border-primary/30"
                      : "bg-muted/50 text-muted-foreground border-border/50",
                  )}
                >
                  2x por Confronto
                </span>
              </div>
            </button>
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 flex flex-col gap-2">
          <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
            Sistema de pontuação (V/E/D)
          </Label>

          <div className="pt-2">
            <Select value={format} onValueChange={setFormat}>
              <SelectTrigger className="w-full sm:w-[350px] border-border text-foreground focus:ring-1 focus:ring-primary focus:outline-none transition-colors">
                <SelectValue placeholder="Selecione o formato..." />
              </SelectTrigger>

              <SelectContent>
                <SelectGroup>
                  <SelectItem value="single" className="cursor-pointer">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center justify-center w-6 h-6 rounded bg-muted/50 border border-border/50 shrink-0">
                        <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                      </div>
                      <div className="flex flex-col text-left">
                        <span className="font-heading font-bold text-sm uppercase tracking-wide">
                          Turno Único (Ida)
                        </span>
                        <span className="text-[10px] font-sans text-muted-foreground">
                          As equipes se enfrentam apenas 1 vez.
                        </span>
                      </div>
                    </div>
                  </SelectItem>

                  <SelectItem value="round_trip" className="cursor-pointer">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center justify-center w-6 h-6 rounded bg-muted/50 border border-border/50 shrink-0">
                        <ArrowLeftRight className="w-3.5 h-3.5 text-muted-foreground" />
                      </div>
                      <div className="flex flex-col text-left">
                        <span className="font-heading font-bold text-sm uppercase tracking-wide">
                          Turno e Returno (Ida e Volta)
                        </span>
                        <span className="text-[10px] font-sans text-muted-foreground">
                          As equipes se enfrentam 2 vezes na temporada.
                        </span>
                      </div>
                    </div>
                  </SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 flex flex-col gap-2">
          <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
            Sistema de pontuação (V/E/D)
          </Label>

          <div className="flex items-center gap-3">
            <div className="flex flex-1 items-center h-10 rounded-md border border-primary/40 text-primary bg-background ring-offset-background focus-within:ring-1 focus-within:ring-primary/40 focus-within:ring-offset-2 transition-all shadow shadow-primary/6">
              <button
                type="button"
                className="flex items-center justify-center h-full px-2 hover:bg-primary/10 rounded-l-md transition-colors"
              >
                <Minus className="h-4 w-4" />
              </button>
              <Input
                className="w-full bg-transparent text-center font-medium focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus-visible:ring-0"
                type="number"
                defaultValue="3"
              />
              <button
                type="button"
                className="flex items-center justify-center h-full px-2 hover:bg-primary/10 rounded-r-md transition-colors"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <span className="text-muted-foreground font-medium">/</span>

            <div className="flex flex-1 items-center h-10 rounded-md border border-secondary/40 text-secondary bg-background ring-offset-background focus-within:ring-1 focus-within:ring-secondary/40 focus-within:ring-offset-2 transition-all shadow shadow-secondary/6">
              <button
                type="button"
                className="flex items-center justify-center h-full px-2 hover:bg-secondary/20 rounded-l-md transition-colors"
              >
                <Minus className="h-4 w-4" />
              </button>
              <Input
                className="w-full bg-transparent text-center font-medium focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus-visible:ring-0"
                type="number"
                defaultValue="1"
              />
              <button
                type="button"
                className="flex items-center justify-center h-full px-2 hover:bg-secondary/20 rounded-r-md transition-colors"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <span className="text-muted-foreground font-medium">/</span>

            <div className="flex flex-1 items-center h-10 rounded-md border border-tertiary/40 text-tertiary bg-background ring-offset-background focus-within:ring-1 focus-within:ring-tertiary/40 focus-within:ring-offset-2 transition-all shadow shadow-tertiary/6">
              <button
                type="button"
                className="flex items-center justify-center h-full px-2 hover:bg-tertiary/10 rounded-l-md transition-colors"
              >
                <Minus className="h-4 w-4" />
              </button>
              <Input
                className="w-full bg-transparent text-center font-medium focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus-visible:ring-0"
                type="number"
                defaultValue="0"
              />
              <button
                type="button"
                className="flex items-center justify-center h-full px-2 hover:bg-tertiary/10 rounded-r-md transition-colors"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-muted/10 border border-border/50 rounded-xl p-5 flex flex-col gap-4">
        {/* Cabeçalho */}
        <div className="flex flex-col gap-1 border-b border-border/40 pb-3">
          <h3 className="font-heading font-black text-sm text-foreground uppercase tracking-wider flex items-center gap-2">
            <CalendarRange className="w-5 h-5 text-primary" />
            Formato de Disputa
          </h3>
          <p className="font-sans text-xs text-muted-foreground">
            Defina como os confrontos da liga serão organizados durante a
            temporada.
          </p>
        </div>

        {/* Select (Dropdown) */}
        <div className="pt-2">
          <Select value={format} onValueChange={setFormat}>
            <SelectTrigger className="w-full sm:w-[350px] border-border text-foreground focus:ring-1 focus:ring-primary focus:outline-none transition-colors">
              <SelectValue placeholder="Selecione o formato..." />
            </SelectTrigger>

            <SelectContent>
              <SelectGroup>
                <SelectItem value="single" className="cursor-pointer">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-6 h-6 rounded bg-muted/50 border border-border/50 shrink-0">
                      <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="font-heading font-bold text-sm uppercase tracking-wide">
                        Turno Único (Ida)
                      </span>
                      <span className="text-[10px] font-sans text-muted-foreground">
                        As equipes se enfrentam apenas 1 vez.
                      </span>
                    </div>
                  </div>
                </SelectItem>

                <SelectItem value="round_trip" className="cursor-pointer">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-6 h-6 rounded bg-muted/50 border border-border/50 shrink-0">
                      <ArrowLeftRight className="w-3.5 h-3.5 text-muted-foreground" />
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="font-heading font-bold text-sm uppercase tracking-wide">
                        Turno e Returno (Ida e Volta)
                      </span>
                      <span className="text-[10px] font-sans text-muted-foreground">
                        As equipes se enfrentam 2 vezes na temporada.
                      </span>
                    </div>
                  </div>
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="bg-muted/10 border border-border/50 rounded-lg p-4 space-y-5">
        <div className="border-b border-border/40 pb-2">
          <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
            <Scale className="w-5 h-5 text-primary" />
            Critérios de Desempate
          </h3>
        </div>

        <Sortable
          value={criteria}
          onValueChange={setCriteria}
          getItemValue={(item) => item.id}
          orientation="vertical"
        >
          <SortableContent className="flex flex-col gap-3">
            {criteria.map((item, index) => (
              <SortableItem key={item.id} value={item.id} asChild asHandle>
                <div className="group relative flex w-full items-center gap-4 border border-border bg-card/30 py-2 px-4 shadow-sm transition-all hover:bg-muted/20 hover:border-border cursor-grab active:cursor-grabbin border-l-primary hover:border-l-primary border-l-2">
                  <div className="flex items-center justify-center text-muted-foreground/50 group-hover:text-primary transition-colors shrink-0">
                    <GripVertical className="w-5 h-5" />
                  </div>

                  <div className="shrink-0 flex items-center justify-center w-8 h-8 rounded bg-background border border-border/50">
                    <span className="font-heading font-black text-sm text-foreground">
                      {index + 1}º.
                    </span>
                  </div>

                  <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                    <div className="font-heading font-bold text-sm tracking-wide uppercase text-foreground truncate">
                      {item.title}
                    </div>
                    <span className="text-xs text-muted-foreground truncate font-sans font-medium">
                      {item.description}
                    </span>
                  </div>
                </div>
              </SortableItem>
            ))}
          </SortableContent>

          <SortableOverlay>
            <div className="flex w-full items-center gap-4 border border-primary/50 bg-card/80 p-4 shadow-xl backdrop-blur-sm opacity-90 ring-1 ring-primary/20 scale-[1.02] transition-transform">
              <div className="flex items-center justify-center text-primary shrink-0">
                <GripVertical className="w-5 h-5" />
              </div>
              <div className="shrink-0 flex items-center justify-center w-8 h-8 rounded bg-primary/10 border border-primary/30">
                <span className="font-heading font-black text-sm text-primary">
                  #
                </span>
              </div>
              <div className="flex flex-col gap-0.5 flex-1">
                <div className="font-heading font-bold text-sm tracking-wide uppercase text-foreground">
                  Movendo critério...
                </div>
              </div>
            </div>
          </SortableOverlay>
        </Sortable>
      </div>
      

      <div className="grid gap-5">
        <div className="col-span-2 bg-muted/10 border border-border/50 rounded-lg p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-border/40 pb-3">
            <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
              <ArrowDownUp className="w-5 h-5 text-primary" />
              Matriz de Movimentação (Sobe e Cai)
            </h3>
            <span className="bg-muted text-foreground/80 text-[10px] font-bold px-2 py-1 uppercase tracking-widest border border-border/50 rounded-sm">
              Série B
            </span>
          </div>

          <ZonesExtendedSection />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="border bg-primary/2 border-primary/20 rounded-lg p-4 flex flex-col gap-4 relative overflow-hidden group">
              <div className="flex items-center justify-between pl-2">
                <label className="font-bold text-primary flex items-center gap-1.5 uppercase text-xs tracking-widest font-heading">
                  <ArrowUp className="w-4 h-4" />
                  Acesso (Sobe)
                </label>
                <span className="text-[10px] font-bold text-primary uppercase tracking-widest">
                  Destino: Elite
                </span>
              </div>

              <div className="flex flex-1 items-center h-10 rounded-md border border-primary/40 text-primary bg-background ring-offset-background focus-within:ring-1 focus-within:ring-primary/40 focus-within:ring-offset-2 transition-all shadow shadow-primary/6">
                <Button
                  type="button"
                  variant={"outline"}
                  className="flex items-center justify-center h-full hover:bg-primary/10 rounded-l-md transition-colors size-12 rounded-r-none"
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <Input
                  className="w-full bg-transparent text-center font-medium focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus-visible:ring-0 h-full rounded-none"
                  type="number"
                  defaultValue="3"
                />
                <Button
                  type="button"
                  variant={"outline"}
                  className="flex items-center justify-center h-full hover:bg-primary/10 rounded-r-md transition-colors size-12 rounded-l-none"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>

              <div className="mt-1 flex justify-between items-center border-t border-primary/10 pt-3 ml-2">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Posições Diretas:
                </span>
                <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-sm border border-primary/20 shadow-sm">
                  1º ao 4º
                </span>
              </div>
            </div>

            <div className="bg-destructive/2 border border-destructive/20 rounded-lg p-4 flex flex-col gap-4 relative overflow-hidden group">
              <div className="flex items-center justify-between pl-2">
                <label className="font-bold text-destructive flex items-center gap-1.5 uppercase text-xs tracking-widest font-heading">
                  <ArrowDown className="w-4 h-4" />
                  Rebaixamento (Cai)
                </label>
                <span className="text-[10px] font-bold text-destructive uppercase tracking-widest">
                  Destino: Série C
                </span>
              </div>

              <div className="flex flex-1 items-center h-10 rounded-md border border-tertiary/40 text-tertiary bg-background ring-offset-background focus-within:ring-1 focus-within:ring-tertiary/40 focus-within:ring-offset-2 transition-all shadow shadow-tertiary/6">
                <Button
                  variant={"outline"}
                  type="button"
                  className="flex items-center justify-center h-full hover:bg-tertiary/10 rounded-l-md transition-colors size-12 rounded-r-none hover:text-tertiary"
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <Input
                  className="w-full h-full bg-transparent text-center font-medium focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus-visible:ring-0 rounded-none"
                  type="number"
                  defaultValue="0"
                />
                <Button
                  variant={"outline"}
                  type="button"
                  className="flex items-center justify-center h-full hover:bg-tertiary/10 rounded-r-md transition-colors size-12 rounded-l-none hover:text-tertiary"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>

              <div className="mt-1 flex justify-between items-center border-t border-destructive/10 pt-3 ml-2">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Posições Diretas:
                </span>
                <span className="font-mono text-xs font-bold text-destructive bg-destructive/10 px-2 py-0.5 rounded-sm border border-destructive/20 shadow-sm">
                  17º ao 20º
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-4">
            <TooltipProvider delayDuration={150}>
              <div className="flex w-full h-10 gap-0.5 p-1 bg-background rounded-md border border-border/60 shadow-inner overflow-hidden">
                {Array.from({ length: 20 }).map((_, i) => {
                  const pos = i + 1;

                  let bgClass = "bg-muted/30 hover:bg-muted/50";
                  let glowClass = "";
                  let zoneName = "Manutenção";
                  let tooltipContext =
                    "Garante a permanência na elite para a próxima temporada. Cota financeira base.";

                  if (pos === 1) {
                    bgClass = "bg-primary";
                    glowClass =
                      "shadow-[0_0_8px_rgba(var(--primary),0.5)] z-10";
                    zoneName = "Campeão";
                    tooltipContext =
                      "Premiação máxima da liga. Cota milionária e Seed 1 absoluto para a próxima Copa.";
                  } else if (pos >= 2 && pos <= 4) {
                    bgClass = "bg-secondary";
                    glowClass =
                      "shadow-[0_0_8px_rgba(var(--secondary),0.5)] z-10";
                    zoneName = "Vaga na Copa Principal";
                    tooltipContext =
                      "Acesso direto à fase de grupos. Bônus alto de orçamento para a próxima janela.";
                  } else if (pos >= 5 && pos <= 8) {
                    // Nova regra Quaternary
                    bgClass = "bg-quaternary";
                    glowClass =
                      "shadow-[0_0_8px_rgba(var(--quaternary),0.5)] z-10";
                    zoneName = "Copa Secundária / Playoff";
                    tooltipContext =
                      "Classificação para a taça de acesso. Prioridade intermediária no sorteio do Draft.";
                  } else if (pos >= 17 && pos <= 20) {
                    bgClass = "bg-tertiary";
                    glowClass =
                      "shadow-[0_0_8px_rgba(var(--tertiary),0.5)] z-10";
                    zoneName = "Rebaixamento Direto";
                    tooltipContext =
                      "Queda para a divisão inferior. Perda severa de cotas e malus de reputação do clube.";
                  }

                  return (
                    <Tooltip key={pos}>
                      <TooltipTrigger asChild>
                        <div
                          className={`flex-1 rounded-[2px] ${bgClass} ${glowClass} transition-all duration-300 flex items-center justify-center relative group cursor-crosshair`}
                        >
                          {(pos === 1 ||
                            pos === 4 ||
                            pos === 5 ||
                            pos === 8 ||
                            pos === 16 ||
                            pos === 17 ||
                            pos === 20) && (
                            <span className="text-[9px] font-bold font-mono text-background/60 group-hover:text-background/90">
                              {pos}
                            </span>
                          )}
                        </div>
                      </TooltipTrigger>
                      <TooltipContent
                        sideOffset={12}
                        className="flex flex-col gap-2 p-3 max-w-64 bg-popover border border-border shadow-xl"
                      >
                        <div className="flex items-center justify-between border-b border-border/40 pb-2">
                          <span className="font-heading font-bold text-sm text-foreground tabular-nums">
                            {pos}º Lugar
                          </span>
                          <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground px-1.5 py-0.5 bg-muted rounded-sm">
                            {zoneName}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {tooltipContext}
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            </TooltipProvider>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 mt-1 px-1">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded bg-primary shadow-[0_0_8px_rgba(var(--primary),0.6)]"></div>
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                  <Trophy className="w-3 h-3 text-primary" /> Campeão (1º)
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded bg-secondary shadow-[0_0_8px_rgba(var(--secondary),0.6)]"></div>
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                  <Award className="w-3 h-3 text-secondary" /> Copa Principal
                  (2º-4º)
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded bg-quaternary shadow-[0_0_8px_rgba(var(--quaternary),0.5)]"></div>
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                  <Medal className="w-3 h-3 text-quaternary" /> Playoff (5º-8º)
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded bg-muted/40 border border-border/60"></div>
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Manutenção (9º-16º)
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded bg-tertiary shadow-[0_0_8px_rgba(var(--tertiary),0.6)]"></div>
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                  <ArrowDown className="w-3 h-3 text-tertiary" /> Rebaixamento
                  (17º-20º)
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-muted/10 border border-border/50 rounded-lg p-4 space-y-5">
        <div className="border-b border-border/40 pb-2">
          <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
            <SlidersHorizontal className="w-5 h-5 text-primary" />
            Identidade
          </h3>
        </div>

       

        <FieldGroup className="w-full gap-4">
          {/* OPÇÃO 1: Backup no Google (Original corrigido) */}
          <FieldLabel
            htmlFor="switch-google-backup"
            className="group relative block w-full cursor-pointer rounded-xl bg-card transition-all duration-300 hover:border-primary/30 hover:bg-accent/30 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5! border-none outline-none has-data-[state=checked]:shadow-none"
          >
            <div className="absolute top-0 left-0 w-0.5 h-full z-10 transition-all duration-300 bg-zinc-600 group-has-data-[state=checked]:bg-primary group-has-data-[state=checked]:shadow-[0_0_12px_var(--primary)]" />

            <Field
              orientation="horizontal"
              className="flex w-full items-center gap-4 outline-none"
            >
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background transition-colors duration-300 group-has-data-[state=checked]:border-primary/30 group-has-data-[state=checked]:bg-primary/10">
                <img
                  src="https://cdn.shadcnstudio.com/ss-assets/brand-logo/google-icon.png?width=20&height=20&format=auto"
                  alt="Google Icon"
                  className="size-5 drop-shadow-sm grayscale transition-all duration-300 group-has-data-[state=checked]:grayscale-0"
                />
              </div>

              <FieldContent className="grid grow gap-1">
                <FieldTitle className="text-sm font-medium tracking-wide text-foreground">
                  Backup no Google Cloud
                </FieldTitle>
                <FieldDescription className="text-xs text-muted-foreground">
                  Sincronize arquivos .opt, escudos e dados de validação da
                  liga.
                </FieldDescription>
              </FieldContent>

              <Switch id="switch-google-backup" />
            </Field>
          </FieldLabel>

          {/* OPÇÃO 2: Validação de Confrontos (Usando o ícone Swords) */}
          <FieldLabel
            htmlFor="switch-auto-validation"
            className="group relative block w-full cursor-pointer rounded-xl bg-card transition-all duration-300 hover:border-primary/30 hover:bg-accent/30 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5! border-none outline-none has-data-[state=checked]:shadow-none"
          >
            <div className="absolute top-0 left-0 w-0.5 h-full z-10 transition-all duration-300 bg-zinc-600 group-has-data-[state=checked]:bg-primary group-has-data-[state=checked]:shadow-[0_0_12px_var(--primary)]" />

            <Field
              orientation="horizontal"
              className="flex w-full items-center gap-4 outline-none"
            >
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background transition-colors duration-300 group-has-data-[state=checked]:border-primary/30 group-has-data-[state=checked]:bg-primary/10">
                <Swords className="size-5 text-muted-foreground transition-all duration-300 group-has-data-[state=checked]:text-primary" />
              </div>

              <FieldContent className="grid grow gap-1">
                <FieldTitle className="text-sm font-medium tracking-wide text-foreground">
                  Validação Automática
                </FieldTitle>
                <FieldDescription className="text-xs text-muted-foreground">
                  Validar resultados dos confrontos automaticamente ao fim da
                  rodada.
                </FieldDescription>
              </FieldContent>

              <Switch id="switch-auto-validation" />
            </Field>
          </FieldLabel>

          {/* OPÇÃO 3: Notificações (Usando ícone Bell) */}
          <FieldLabel
            htmlFor="switch-notifications"
            className="group relative block w-full cursor-pointer rounded-xl bg-card transition-all duration-300 hover:border-primary/30 hover:bg-accent/30 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5! border-none outline-none has-data-[state=checked]:shadow-none"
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
                  Notificações da Liga
                </FieldTitle>
                <FieldDescription className="text-xs text-muted-foreground">
                  Receba alertas sobre fechamento de mercado e início das
                  partidas.
                </FieldDescription>
              </FieldContent>

              <Switch id="switch-notifications" />
            </Field>
          </FieldLabel>

          {/* OPÇÃO 4: Atualização em Background (Usando ícone RefreshCw) */}
          <FieldLabel
            htmlFor="switch-background-sync"
            className="group relative block w-full cursor-pointer rounded-xl bg-card transition-all duration-300 hover:border-primary/30 hover:bg-accent/30 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5! border-none outline-none has-data-[state=checked]:shadow-none"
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
                  Sincronização Contínua
                </FieldTitle>
                <FieldDescription className="text-xs text-muted-foreground">
                  Mantenha elencos e pontuações atualizados em segundo plano.
                </FieldDescription>
              </FieldContent>

              <Switch id="switch-background-sync" />
            </Field>
          </FieldLabel>
        </FieldGroup>
      </div>

      <CalendarAndDeadlinesSection />

      <RegistrationAndApprovalSection />
    </div>
  );
}
