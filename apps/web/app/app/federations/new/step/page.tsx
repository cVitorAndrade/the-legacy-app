"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@repo/ui/components/ui/tabs";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@repo/ui/components/ui/accordion";
import {
  Trophy,
  Settings2,
  MonitorPlay,
  Users,
  ArrowRightLeft,
  ArrowUp,
  ArrowDown,
  SlidersHorizontal,
  Award,
  ArrowDownUp,
  Scale,
  Minus,
  Plus,
  ShieldAlert,
  ArrowDownRight,
  ArrowUpRight,
  Medal,
} from "lucide-react";
import { Label } from "@repo/ui/components/ui/label";
import { Input } from "@repo/ui/components/ui/input";
import { cn } from "@repo/ui/lib/utils";
import { Button } from "@repo/ui/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@repo/ui/components/ui/tooltip";
import {
  Sortable,
  SortableContent,
  SortableItem,
  SortableOverlay,
} from "@repo/ui/components/ui/sortable";
import { BasicInfoSection } from "./basic-info-section";

const StatCard = ({
  label,
  value,
  valueColor = "text-foreground",
}: {
  label: string;
  value: string | number;
  valueColor?: string;
}) => (
  <div className="flex flex-col items-center justify-center p-4 bg-card border border-border/50 shadow-sm rounded-none">
    <span className="text-xs font-sans font-semibold text-muted-foreground uppercase tracking-wider mb-2">
      {label}
    </span>
    <span className={`text-2xl font-heading font-bold ${valueColor}`}>
      {value}
    </span>
  </div>
);

const ConfigSwitch = ({
  title,
  description,
  defaultChecked = false,
  activeColorClass = "bg-primary",
}: {
  title: string;
  description: string;
  defaultChecked?: boolean;
  activeColorClass?: string;
}) => {
  const [checked, setChecked] = useState(defaultChecked);
  return (
    <div className="flex items-start justify-between gap-4 p-4 transition-colors bg-card border border-border/40 hover:border-border rounded-none">
      <div className="flex flex-col gap-1">
        <h4 className="text-sm font-semibold text-foreground">{title}</h4>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <button
        onClick={() => setChecked(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${checked ? activeColorClass : "bg-muted"}`}
      >
        <span
          className={`pointer-events-none block h-4 w-4 rounded-full bg-background shadow-lg ring-0 transition-transform ${checked ? "translate-x-4" : "translate-x-0"}`}
        />
      </button>
    </div>
  );
};

const leagueTabs = [
  {
    name: "Format & Setup",
    value: "format-setup",
    content: (
      <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Nome da Competição
            </label>
            <div className="flex items-center px-3 h-10 w-full border border-border bg-card text-sm text-foreground focus-within:ring-1 focus-within:ring-primary transition-all rounded-none">
              Série A Elite
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Formato Base
            </label>
            <div className="flex items-center justify-between px-3 h-10 w-full border border-border bg-card text-sm text-foreground focus-within:ring-1 focus-within:ring-primary transition-all cursor-pointer rounded-none">
              Pontos Corridos (Ida e Volta)
              <Settings2 className="w-4 h-4 text-muted-foreground" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Times" value="20" />
          <StatCard label="Rodadas" value="38" />
          <StatCard
            label="Rebaixamento"
            value="4"
            valueColor="text-destructive"
          />
          <StatCard label="Promovidos" value="3" valueColor="text-primary" />
        </div>
      </div>
    ),
  },
  {
    name: "Integração PES 6",
    value: "pes6-integration",
    content: (
      <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
        <div className="border-b border-border pb-2 mb-2">
          <h3 className="font-heading text-xs font-bold text-primary uppercase tracking-widest flex items-center gap-2">
            <MonitorPlay className="w-4 h-4" />
            Configurações Específicas da Engine
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-3">
          <ConfigSwitch
            title="Seedings por OVR Médio do Elenco"
            description="Utiliza a média geral dos atributos dos jogadores para definir as cabeças de chave no sorteio, prevenindo confrontos de alto nível nas primeiras fases."
            defaultChecked={true}
          />
          <ConfigSwitch
            title="Regra de Gol Fora (Away Goals)"
            description="Desativado por padrão na engine do jogo para esta configuração de partida. Ative para forçar a regra no painel."
            defaultChecked={false}
          />
        </div>
      </div>
    ),
  },
  {
    name: "Premiação",
    value: "prizes",
    content: (
      // <div className="grid grid-cols-2 gap-4">
      //   <div className="bg-muted/10 border border-border/50 rounded-lg p-4 space-y-5">
      //     <div className="border-b border-border/40 pb-2">
      //       <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
      //         <SlidersHorizontal className="w-5 h-5 text-primary" />
      //         Identidade
      //       </h3>
      //     </div>

      //     <div className="flex flex-col gap-3">
      //       <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
      //         Nome da competição
      //       </Label>
      //       <Input className="bg-card" />
      //     </div>

      //     <div className="flex flex-col gap-3">
      //       <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
      //         Apelido da competição
      //       </Label>
      //       <Input className="bg-card" />
      //     </div>
      //   </div>
      //   <div className="bg-muted/10 border border-border/50 rounded-lg p-4 space-y-5">
      //     <div className="border-b border-border/40 pb-2">
      //       <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
      //         <ArrowDownUp className="w-5 h-5 text-primary" />
      //         Zonas de Classificação
      //       </h3>
      //     </div>

      //     <div className="flex flex-col gap-3">
      //       <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
      //         Nome da competição
      //       </Label>
      //       <Input className="bg-card" />
      //     </div>

      //     <div className="flex flex-col gap-3">
      //       <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
      //         Apelido da competição
      //       </Label>
      //       <Input className="bg-card" />
      //     </div>
      //   </div>
      //   <div className="bg-muted/10 border border-border/50 rounded-lg p-4 space-y-5">
      //     <div className="border-b border-border/40 pb-2">
      //       <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
      //         <Scale className="w-5 h-5 text-primary" />
      //         Critérios de Desempate
      //       </h3>
      //     </div>

      //     <div className="flex flex-col gap-3">
      //       <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
      //         Nome da competição
      //       </Label>
      //       <Input className="bg-card" />
      //     </div>

      //     <div className="flex flex-col gap-3">
      //       <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
      //         Apelido da competição
      //       </Label>
      //       <Input className="bg-card" />
      //     </div>
      //   </div>
      //   <div className="bg-muted/10 border border-border/50 rounded-lg p-4 space-y-5">
      //     <div className="border-b border-border/40 pb-2">
      //       <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
      //         <Scale className="w-5 h-5 text-primary" />
      //         Critérios de Desempate
      //       </h3>
      //     </div>

      //     <div className="flex flex-col gap-3">
      //       <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
      //         Nome da competição
      //       </Label>
      //       <Input className="bg-card" />
      //     </div>

      //     <div className="col-span-2 sm:col-span-1 flex flex-col gap-2">
      //       <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
      //         Sistema de pontuação (V/E/D)
      //       </Label>

      //       <div className="flex items-center gap-3">
      //         <div className="flex flex-1 items-center h-10 rounded-md border border-primary/40 text-primary bg-background ring-offset-background focus-within:ring-1 focus-within:ring-primary/40 focus-within:ring-offset-2 transition-all shadow shadow-primary/6">
      //           <button
      //             type="button"
      //             className="flex items-center justify-center h-full px-2 hover:bg-primary/10 rounded-l-md transition-colors"
      //           >
      //             <Minus className="h-4 w-4" />
      //           </button>
      //           <Input
      //             className="w-full bg-transparent text-center font-medium focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus-visible:ring-0"
      //             type="number"
      //             defaultValue="3"
      //           />
      //           <button
      //             type="button"
      //             className="flex items-center justify-center h-full px-2 hover:bg-primary/10 rounded-r-md transition-colors"
      //           >
      //             <Plus className="h-4 w-4" />
      //           </button>
      //         </div>

      //         <span className="text-muted-foreground font-medium">/</span>

      //         <div className="flex flex-1 items-center h-10 rounded-md border border-secondary/40 text-secondary bg-background ring-offset-background focus-within:ring-1 focus-within:ring-secondary/40 focus-within:ring-offset-2 transition-all shadow shadow-secondary/6">
      //           <button
      //             type="button"
      //             className="flex items-center justify-center h-full px-2 hover:bg-secondary/20 rounded-l-md transition-colors"
      //           >
      //             <Minus className="h-4 w-4" />
      //           </button>
      //           <Input
      //             className="w-full bg-transparent text-center font-medium focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus-visible:ring-0"
      //             type="number"
      //             defaultValue="1"
      //           />
      //           <button
      //             type="button"
      //             className="flex items-center justify-center h-full px-2 hover:bg-secondary/20 rounded-r-md transition-colors"
      //           >
      //             <Plus className="h-4 w-4" />
      //           </button>
      //         </div>

      //         <span className="text-muted-foreground font-medium">/</span>

      //         <div className="flex flex-1 items-center h-10 rounded-md border border-tertiary/40 text-tertiary bg-background ring-offset-background focus-within:ring-1 focus-within:ring-tertiary/40 focus-within:ring-offset-2 transition-all shadow shadow-tertiary/6">
      //           <button
      //             type="button"
      //             className="flex items-center justify-center h-full px-2 hover:bg-tertiary/10 rounded-l-md transition-colors"
      //           >
      //             <Minus className="h-4 w-4" />
      //           </button>
      //           <Input
      //             className="w-full bg-transparent text-center font-medium focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus-visible:ring-0"
      //             type="number"
      //             defaultValue="0"
      //           />
      //           <button
      //             type="button"
      //             className="flex items-center justify-center h-full px-2 hover:bg-tertiary/10 rounded-r-md transition-colors"
      //           >
      //             <Plus className="h-4 w-4" />
      //           </button>
      //         </div>
      //       </div>
      //     </div>
      //   </div>

      //   <div className="grid grid-cols-1 col-span-2 md:grid-cols-2 gap-5">
      //     <div className="col-span-2 bg-muted/10 border border-border/50 rounded-lg p-5 space-y-5">
      //       <div className="flex items-center justify-between border-b border-border/40 pb-3">
      //         <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
      //           <ArrowDownUp className="w-5 h-5 text-primary" />
      //           Matriz de Movimentação (Sobe e Cai)
      //         </h3>
      //         <span className="bg-muted text-foreground/80 text-[10px] font-bold px-2 py-1 uppercase tracking-widest border border-border/50 rounded-sm">
      //           Série B
      //         </span>
      //       </div>

      //       <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      //         <div className="border bg-primary/2 border-primary/20 rounded-lg p-4 flex flex-col gap-4 relative overflow-hidden group">
      //           <div className="flex items-center justify-between pl-2">
      //             <label className="font-bold text-primary flex items-center gap-1.5 uppercase text-xs tracking-widest font-heading">
      //               <ArrowUp className="w-4 h-4" />
      //               Acesso (Sobe)
      //             </label>
      //             <span className="text-[10px] font-bold text-primary/60 uppercase tracking-widest">
      //               Destino: Elite
      //             </span>
      //           </div>

      //           <div className="flex flex-1 items-center h-10 rounded-md border border-primary/40 text-primary bg-background ring-offset-background focus-within:ring-1 focus-within:ring-primary/40 focus-within:ring-offset-2 transition-all shadow shadow-primary/6">
      //             <Button
      //               type="button"
      //               variant={"outline"}
      //               className="flex items-center justify-center h-full hover:bg-primary/10 rounded-l-md transition-colors size-12 rounded-r-none"
      //             >
      //               <Minus className="h-4 w-4" />
      //             </Button>
      //             <Input
      //               className="w-full bg-transparent text-center font-medium focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus-visible:ring-0 h-full rounded-none"
      //               type="number"
      //               defaultValue="3"
      //             />
      //             <Button
      //               type="button"
      //               variant={"outline"}
      //               className="flex items-center justify-center h-full hover:bg-primary/10 rounded-r-md transition-colors size-12 rounded-l-none"
      //             >
      //               <Plus className="h-4 w-4" />
      //             </Button>
      //           </div>

      //           <div className="mt-1 flex justify-between items-center border-t border-primary/10 pt-3 ml-2">
      //             <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
      //               Posições Diretas:
      //             </span>
      //             <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-sm border border-primary/20 shadow-sm">
      //               1º ao 4º
      //             </span>
      //           </div>
      //         </div>

      //         <div className="bg-destructive/2 border border-destructive/20 rounded-lg p-4 flex flex-col gap-4 relative overflow-hidden group">
      //           <div className="flex items-center justify-between pl-2">
      //             <label className="font-bold text-destructive flex items-center gap-1.5 uppercase text-xs tracking-widest font-heading">
      //               <ArrowDown className="w-4 h-4" />
      //               Rebaixamento (Cai)
      //             </label>
      //             <span className="text-[10px] font-bold text-destructive/60 uppercase tracking-widest">
      //               Destino: Série C
      //             </span>
      //           </div>

      //           <div className="flex flex-1 items-center h-10 rounded-md border border-tertiary/40 text-tertiary bg-background ring-offset-background focus-within:ring-1 focus-within:ring-tertiary/40 focus-within:ring-offset-2 transition-all shadow shadow-tertiary/6">
      //             <Button
      //               variant={"outline"}
      //               type="button"
      //               className="flex items-center justify-center h-full hover:bg-tertiary/10 rounded-l-md transition-colors size-12 rounded-r-none hover:text-tertiary"
      //             >
      //               <Minus className="h-4 w-4" />
      //             </Button>
      //             <Input
      //               className="w-full h-full bg-transparent text-center font-medium focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus-visible:ring-0 rounded-none"
      //               type="number"
      //               defaultValue="0"
      //             />
      //             <Button
      //               variant={"outline"}
      //               type="button"
      //               className="flex items-center justify-center h-full hover:bg-tertiary/10 rounded-r-md transition-colors size-12 rounded-l-none hover:text-tertiary"
      //             >
      //               <Plus className="h-4 w-4" />
      //             </Button>
      //           </div>

      //           <div className="mt-1 flex justify-between items-center border-t border-destructive/10 pt-3 ml-2">
      //             <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
      //               Posições Diretas:
      //             </span>
      //             <span className="font-mono text-xs font-bold text-destructive bg-destructive/10 px-2 py-0.5 rounded-sm border border-destructive/20 shadow-sm">
      //               17º ao 20º
      //             </span>
      //           </div>
      //         </div>
      //       </div>

      //       <div className="flex flex-col gap-4">
      //         <TooltipProvider delayDuration={150}>
      //           <div className="flex w-full h-10 gap-0.5 p-1 bg-background rounded-md border border-border/60 shadow-inner overflow-hidden">
      //             {Array.from({ length: 20 }).map((_, i) => {
      //               const pos = i + 1;

      //               let bgClass = "bg-muted/30 hover:bg-muted/50";
      //               let glowClass = "";
      //               let zoneName = "Manutenção";
      //               let tooltipContext =
      //                 "Garante a permanência na elite para a próxima temporada. Cota financeira base.";

      //               if (pos === 1) {
      //                 bgClass = "bg-primary";
      //                 glowClass =
      //                   "shadow-[0_0_8px_rgba(var(--primary),0.5)] z-10";
      //                 zoneName = "Campeão";
      //                 tooltipContext =
      //                   "Premiação máxima da liga. Cota milionária e Seed 1 absoluto para a próxima Copa.";
      //               } else if (pos >= 2 && pos <= 4) {
      //                 bgClass = "bg-secondary";
      //                 glowClass =
      //                   "shadow-[0_0_8px_rgba(var(--secondary),0.5)] z-10";
      //                 zoneName = "Vaga na Copa Principal";
      //                 tooltipContext =
      //                   "Acesso direto à fase de grupos. Bônus alto de orçamento para a próxima janela.";
      //               } else if (pos >= 5 && pos <= 8) {
      //                 // Nova regra Quaternary
      //                 bgClass = "bg-quaternary";
      //                 glowClass =
      //                   "shadow-[0_0_8px_rgba(var(--quaternary),0.5)] z-10";
      //                 zoneName = "Copa Secundária / Playoff";
      //                 tooltipContext =
      //                   "Classificação para a taça de acesso. Prioridade intermediária no sorteio do Draft.";
      //               } else if (pos >= 17 && pos <= 20) {
      //                 bgClass = "bg-tertiary";
      //                 glowClass =
      //                   "shadow-[0_0_8px_rgba(var(--tertiary),0.5)] z-10";
      //                 zoneName = "Rebaixamento Direto";
      //                 tooltipContext =
      //                   "Queda para a divisão inferior. Perda severa de cotas e malus de reputação do clube.";
      //               }

      //               return (
      //                 <Tooltip key={pos}>
      //                   <TooltipTrigger asChild>
      //                     <div
      //                       className={`flex-1 rounded-[2px] ${bgClass} ${glowClass} transition-all duration-300 flex items-center justify-center relative group cursor-crosshair`}
      //                     >
      //                       {(pos === 1 ||
      //                         pos === 4 ||
      //                         pos === 5 ||
      //                         pos === 8 ||
      //                         pos === 16 ||
      //                         pos === 17 ||
      //                         pos === 20) && (
      //                         <span className="text-[9px] font-bold font-mono text-background/60 group-hover:text-background/90">
      //                           {pos}
      //                         </span>
      //                       )}
      //                     </div>
      //                   </TooltipTrigger>
      //                   <TooltipContent
      //                     sideOffset={12}
      //                     className="flex flex-col gap-2 p-3 max-w-64 bg-popover border border-border shadow-xl"
      //                   >
      //                     <div className="flex items-center justify-between border-b border-border/40 pb-2">
      //                       <span className="font-heading font-bold text-sm text-foreground">
      //                         {pos}º Lugar
      //                       </span>
      //                       <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground px-1.5 py-0.5 bg-muted rounded-sm">
      //                         {zoneName}
      //                       </span>
      //                     </div>
      //                     <p className="text-xs text-muted-foreground leading-relaxed">
      //                       {tooltipContext}
      //                     </p>
      //                   </TooltipContent>
      //                 </Tooltip>
      //               );
      //             })}
      //           </div>
      //         </TooltipProvider>

      //         <div className="flex flex-wrap items-center gap-x-6 gap-y-3 mt-1 px-1">
      //           <div className="flex items-center gap-2">
      //             <div className="w-2.5 h-2.5 rounded bg-primary shadow-[0_0_8px_rgba(var(--primary),0.6)]"></div>
      //             <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
      //               <Trophy className="w-3 h-3 text-primary" /> Campeão (1º)
      //             </span>
      //           </div>

      //           <div className="flex items-center gap-2">
      //             <div className="w-2.5 h-2.5 rounded bg-secondary shadow-[0_0_8px_rgba(var(--secondary),0.6)]"></div>
      //             <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
      //               <Award className="w-3 h-3 text-secondary" /> Copa Principal
      //               (2º-4º)
      //             </span>
      //           </div>

      //           <div className="flex items-center gap-2">
      //             <div className="w-2.5 h-2.5 rounded bg-quaternary shadow-[0_0_8px_rgba(var(--quaternary),0.5)]"></div>
      //             <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
      //               <Medal className="w-3 h-3 text-quaternary" /> Playoff
      //               (5º-8º)
      //             </span>
      //           </div>

      //           <div className="flex items-center gap-2">
      //             <div className="w-2.5 h-2.5 rounded bg-muted/40 border border-border/60"></div>
      //             <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
      //               Manutenção (9º-16º)
      //             </span>
      //           </div>

      //           <div className="flex items-center gap-2">
      //             <div className="w-2.5 h-2.5 rounded bg-tertiary shadow-[0_0_8px_rgba(var(--tertiary),0.6)]"></div>
      //             <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
      //               <ArrowDown className="w-3 h-3 text-tertiary" /> Rebaixamento
      //               (17º-20º)
      //             </span>
      //           </div>
      //         </div>
      //       </div>
      //     </div>
      //   </div>
      // </div>

      <BasicInfoSection />
    ),
  },
];

const copaTabs = [
  {
    name: "Format & Setup",
    value: "format-setup-copa",
    content: (
      <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Nome da Competição
            </label>
            <div className="flex items-center px-3 h-10 w-full border border-border bg-card text-sm text-foreground focus-within:ring-1 focus-within:ring-secondary transition-all rounded-none">
              Copa Nacional
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Formato Base
            </label>
            <div className="flex items-center justify-between px-3 h-10 w-full border border-border bg-card text-sm text-foreground focus-within:ring-1 focus-within:ring-secondary transition-all cursor-pointer rounded-none">
              Mata-mata Clássico (Knockout)
              <Settings2 className="w-4 h-4 text-muted-foreground" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Times" value="32" />
          <StatCard label="Fases" value="5" />
          <StatCard
            label="Potes Sorteio"
            value="4"
            valueColor="text-secondary"
          />
          <StatCard label="Final" value="Única" valueColor="text-foreground" />
        </div>
      </div>
    ),
  },
  {
    name: "Integração PES 6",
    value: "pes6-integration-copa",
    content: (
      <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
        <div className="border-b border-border pb-2 mb-2">
          <h3 className="font-heading text-xs font-bold text-secondary uppercase tracking-widest flex items-center gap-2">
            <MonitorPlay className="w-4 h-4" />
            Configurações de Chaveamento
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-3">
          <ConfigSwitch
            title="Sorteio Direcionado por Reputação"
            description="Protege os times de maior reputação para que entrem apenas em fases mais avançadas ou não se enfrentem logo de início."
            defaultChecked={true}
            activeColorClass="bg-secondary"
          />
          <ConfigSwitch
            title="Regra de Gol Fora (Away Goals)"
            description="Ativado. A regra padrão de gols marcados fora de casa será o critério de desempate principal nas fases de ida e volta."
            defaultChecked={true}
            activeColorClass="bg-secondary"
          />
        </div>
      </div>
    ),
  },
];

export default function CompetitionsAccordion() {
  

  const [currentStep, setCurrentStep] = useState<number>(1);

  const increment = () => {
    setCurrentStep((prev) => Math.min(prev + 1, steps.length));
  };

  const decrement = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  const steps = [
    { id: 1, label: "IMPORTAÇÃO DE BASE" },
    { id: 2, label: "ESTRUTURA TÁTICA" },
    { id: 3, label: "REGRAS DE OVR" },
    { id: 4, label: "PRÉ-ALOCAÇÃO" },
    { id: 5, label: "REGRAS DE MERCADO" },
    { id: 6, label: "SORTEIO DO DRAFT" },
    { id: 7, label: "REVISÃO E DEPLOY" },
  ];

  const [activeTab, setActiveTab] = useState("prizes");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [underlineStyle, setUnderlineStyle] = useState({ left: 0, width: 0 });

  const [activeTabCopa, setActiveTabCopa] = useState("format-setup-copa");
  const tabRefsCopa = useRef<(HTMLButtonElement | null)[]>([]);
  const [underlineStyleCopa, setUnderlineStyleCopa] = useState({
    left: 0,
    width: 0,
  });

  useLayoutEffect(() => {
    const activeIndex = leagueTabs.findIndex((tab) => tab.value === activeTab);
    const activeTabElement = tabRefs.current[activeIndex];

    if (activeTabElement) {
      const { offsetLeft, offsetWidth } = activeTabElement;
      setUnderlineStyle({
        left: offsetLeft,
        width: offsetWidth,
      });
    }
  }, [activeTab]);

  useLayoutEffect(() => {
    const activeIndex = copaTabs.findIndex(
      (tab) => tab.value === activeTabCopa,
    );
    const activeTabElement = tabRefsCopa.current[activeIndex];

    if (activeTabElement) {
      const { offsetLeft, offsetWidth } = activeTabElement;
      setUnderlineStyleCopa({
        left: offsetLeft,
        width: offsetWidth,
      });
    }
  }, [activeTabCopa]);

  return (
    <div className="py-4 flex flex-col gap-4">
      <div className="flex gap-2">
        <button onClick={decrement} className="p-2 bg-muted text-xs rounded">
          -1
        </button>
        <button onClick={increment} className="p-2 bg-muted text-xs rounded">
          +1
        </button>
      </div>

      <header className="mb-10 flex flex-col lg:flex-row lg:justify-between lg:items-start gap-6 relative z-10 border-b border-border/40 pb-8">
        <div className="max-w-2xl mt-1">
          <div className="flex items-center gap-4 mb-4">
            <div className="flex items-center gap-1.5 bg-primary/10 px-2.5 py-1 rounded-sm border border-primary/30 w-fit shadow-[0_0_15px_rgba(var(--primary),0.05)]">
              <span className="size-1.5 bg-primary rounded-full animate-pulse shadow-[0_0_10px_var(--primary)]"></span>
              <span className="text-primary font-heading font-bold text-[10px] tracking-widest uppercase mt-0.5">
                CONFIGURAÇÃO DAS COMPETIÇÕES
              </span>
            </div>
            <span className="text-muted-foreground font-heading font-bold text-[11px] tracking-[0.2em] uppercase mt-0.5 flex items-center gap-2">
              <div className="w-1 h-1 rounded-full bg-muted-foreground/50"></div>
              Passo 0{currentStep} de 0{steps.length}
            </span>
          </div>

          <h1 className="text-4xl md:text-5xl font-heading uppercase font-black tracking-tighter text-foreground mb-3">
            COMPETIÇÕES &{" "}
            <span className="text-primary drop-shadow-[0_0_15px_rgba(var(--primary),0.3)]">
              FORMATOS
            </span>
          </h1>

          <p className="text-muted-foreground font-sans font-medium text-sm leading-relaxed">
            Crie e configure toda a estrutura competitiva da federação. Defina
            as competições oficiais da temporada, organize formatos de disputa,
            participantes, calendário e regras gerais de funcionamento.
            Estruture o ambiente competitivo que será utilizado ao longo de toda
            a temporada da federação.
          </p>
        </div>

        <div className="flex flex-col border-l-2 border-border/30 pl-5 py-1 relative shrink-0 min-w-[280px]">
          <div
            className="absolute -left-0.5 top-0 w-0.5 bg-primary shadow-[0_0_8px_var(--primary)] transition-all duration-700 ease-out"
            style={{ height: `${(currentStep / steps.length) * 100}%` }}
          ></div>

          <ul className="space-y-3 font-mono text-[10px] tracking-widest uppercase">
            {steps.map((step) => {
              const isActive = currentStep === step.id;
              const isCompleted = currentStep > step.id;

              return (
                <li
                  key={step.id}
                  className={`flex items-center gap-3 transition-colors duration-300 ${
                    isActive
                      ? "text-primary font-bold"
                      : isCompleted
                        ? "text-muted-foreground"
                        : "text-muted-foreground/40"
                  }`}
                >
                  {isActive ? (
                    <div className="w-1.5 h-1.5 rounded-full bg-primary shadow-[0_0_8px_var(--primary)] shrink-0"></div>
                  ) : isCompleted ? (
                    <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground shrink-0"></div>
                  ) : (
                    <div className="w-1.5 h-1.5 rounded-full border border-muted-foreground/40 shrink-0"></div>
                  )}

                  <span className="flex items-center">
                    SEQ_0{step.id}: {step.label}
                    {isActive && (
                      <span className="ml-2 animate-pulse text-primary text-base leading-none mb-1">
                        _
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-6 gap-6 mt-2">
        <div className="lg:col-span-4 flex flex-col gap-6">
          <Accordion type="multiple" className="flex flex-col gap-4">
            <AccordionItem
              value="serie-a-elite"
              className="relative rounded-none bg-bento-card/40 overflow-hidden transition-all border-none shadow"
            >
              <div className="absolute top-0 left-0 w-1 h-full bg-primary shadow-[0_0_12px_var(--primary)] z-10" />

              <AccordionTrigger className="hover:bg-card/50 px-6 py-4 transition-colors hover:no-underline w-full border-b border-border/40">
                <div className="flex items-center justify-between w-full pr-4">
                  <div className="flex items-center gap-4 text-left">
                    <div className="flex items-center gap-3">
                      <span className="bg-muted text-foreground/80 text-[10px] font-bold px-2 py-1">
                        LIGA
                      </span>
                      <h2 className="text-foreground font-heading font-bold text-base tracking-wide">
                        Série A Elite
                      </h2>
                    </div>

                    <div className="w-px h-4 bg-border/60 hidden xl:block" />

                    <div className="hidden xl:flex items-center gap-3 text-[13px] font-medium text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" />
                        20 Times
                      </span>
                      <span className="text-muted-foreground/40">•</span>
                      <span className="flex items-center gap-1.5">
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        Ida e Volta
                      </span>
                      <span className="text-muted-foreground/40">•</span>
                      <span className="flex items-center gap-1.5 text-primary">
                        <ArrowUp className="w-3.5 h-3.5" />4 Sobem
                      </span>
                      <span className="text-muted-foreground/40">•</span>
                      <span className="flex items-center gap-1.5 text-destructive">
                        <ArrowDown className="w-3.5 h-3.5" />4 Caem
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 px-3 py-1 bg-serie-1/10 text-serie-1 text-sm font-semibold border border-serie-1/40 shadow shadow-serie-1/10 rounded-none font-heading">
                    <Award className="size-4" />
                    1° Divisão
                  </div>
                </div>
              </AccordionTrigger>

              <AccordionContent className="pt-0">
                <Tabs
                  value={activeTab}
                  onValueChange={setActiveTab}
                  className="flex flex-col w-full"
                >
                  <div className="border-b border-border bg-bento-card/20 relative">
                    <TabsList className="relative flex justify-start h-auto p-0 px-5 overflow-x-auto bg-transparent border-none rounded-none no-scrollbar">
                      {leagueTabs.map((tab, index) => (
                        <TabsTrigger
                          key={tab.value}
                          value={tab.value}
                          ref={(el) => {
                            tabRefs.current[index] = el;
                          }}
                          className="relative z-10 px-4 py-4 text-xs font-bold uppercase tracking-wider transition-colors border-0 rounded-none whitespace-nowrap text-muted-foreground hover:text-foreground bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none"
                        >
                          {tab.name}
                        </TabsTrigger>
                      ))}

                      <motion.div
                        className="absolute bottom-0 z-20 h-0.5 bg-primary shadow-[0_-2px_10px_rgba(156,255,147,0.5)]"
                        layoutId="underline-liga"
                        style={{
                          left: underlineStyle.left,
                          width: underlineStyle.width,
                        }}
                        transition={{
                          type: "spring",
                          stiffness: 500,
                          damping: 35,
                        }}
                      />
                    </TabsList>
                  </div>

                  <div className="p-5 md:p-6 bg-background/30">
                    {leagueTabs.map(({ content, value }) => (
                      <TabsContent
                        key={value}
                        value={value}
                        className="mt-0 ring-offset-background focus-visible:outline-none"
                      >
                        {content}
                      </TabsContent>
                    ))}
                  </div>
                </Tabs>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem
              value="copa-nacional"
              className="relative rounded-none bg-bento-card/40 overflow-hidden transition-all border-none shadow shadow-secondary/4"
            >
              <div className="absolute top-0 left-0 w-1 h-full bg-secondary shadow-[0_0_12px_var(--secondary)] z-10" />

              <AccordionTrigger className="hover:bg-card/50 px-6 py-4 transition-colors hover:no-underline [&[data-state=open]>div>div>svg]:text-secondary w-full border-b border-border/40">
                <div className="flex items-center justify-between w-full pr-4">
                  <div className="flex items-center gap-4 text-left">
                    <div className="flex items-center gap-3">
                      <span className="bg-muted text-foreground/80 text-[10px] font-bold px-2 py-1">
                        COPA
                      </span>
                      <div className="flex items-center gap-2">
                        <h2 className="text-foreground font-heading font-bold text-base tracking-wide">
                          Copa Nacional
                        </h2>
                        <span className="bg-secondary/10 border border-secondary/30 text-secondary text-[9px] font-bold px-1.5 py-0.5 uppercase tracking-widest hidden sm:inline-block">
                          Principal
                        </span>
                      </div>
                    </div>

                    <div className="w-px h-4 bg-border/60 hidden xl:block" />

                    <div className="hidden xl:flex items-center gap-3 text-[13px] font-medium text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" />
                        32 Times
                      </span>
                      <span className="text-muted-foreground/40">•</span>
                      <span className="flex items-center gap-1.5">
                        <Trophy className="w-3.5 h-3.5" />
                        Mata-mata
                      </span>
                      <span className="text-muted-foreground/40">•</span>
                      <span className="flex items-center gap-1.5">
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        Ida e Volta
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 px-3 py-1.5 bg-secondary/10 text-secondary text-xs font-semibold border border-secondary/20 rounded-none">
                    <span className="w-1.5 h-1.5 bg-secondary" />
                    Configurada
                  </div>
                </div>
              </AccordionTrigger>

              <AccordionContent className="pt-0">
                <Tabs
                  value={activeTabCopa}
                  onValueChange={setActiveTabCopa}
                  className="flex flex-col w-full"
                >
                  <div className="border-b border-border bg-bento-card/20 relative">
                    <TabsList className="relative flex justify-start h-auto p-0 px-5 overflow-x-auto bg-transparent border-none rounded-none no-scrollbar">
                      {copaTabs.map((tab, index) => (
                        <TabsTrigger
                          key={tab.value}
                          value={tab.value}
                          ref={(el) => {
                            tabRefsCopa.current[index] = el;
                          }}
                          className="relative z-10 px-4 py-4 text-xs font-bold uppercase tracking-wider transition-colors border-0 rounded-none whitespace-nowrap text-muted-foreground hover:text-foreground bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-secondary data-[state=active]:shadow-none"
                        >
                          {tab.name}
                        </TabsTrigger>
                      ))}

                      <motion.div
                        className="absolute bottom-0 z-20 h-0.5 bg-secondary shadow-[0_-2px_10px_rgba(var(--secondary),0.5)]"
                        layoutId="underline-copa"
                        style={{
                          left: underlineStyleCopa.left,
                          width: underlineStyleCopa.width,
                        }}
                        transition={{
                          type: "spring",
                          stiffness: 500,
                          damping: 35,
                        }}
                      />
                    </TabsList>
                  </div>

                  <div className="p-5 md:p-6 bg-background/30">
                    {copaTabs.map(({ content, value }) => (
                      <TabsContent
                        key={value}
                        value={value}
                        className="mt-0 ring-offset-background focus-visible:outline-none bg-"
                      >
                        {content}
                      </TabsContent>
                    ))}
                  </div>
                </Tabs>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </div>
    </div>
  );
}
