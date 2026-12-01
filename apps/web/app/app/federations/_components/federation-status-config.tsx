import { Clock, Lock, Rocket, Send, Shield, Users } from "lucide-react";
import type { ClubAssignmentPolicy } from "../_shared/club-assignment";
import type { FederationEffectiveStatus } from "./federation-types";

export interface FederationStatusVisualConfig {
  label: string;
  actionLabel: string;
  topAccentBar: string;
  leftAccentBar: string;
  cardHover: string;
  glowBg: string;
  badgeClass: string;
  emblemBorder: string;
  emblemFallback: string;
  titleHover: string;
  ctaClass: string;
  progressBar: string;
  isUnavailable: boolean;
  isPending: boolean;
}

export const FEDERATION_STATUS_CONFIG: Record<
  FederationEffectiveStatus,
  FederationStatusVisualConfig
> = {
  open: {
    label: "Aberta",
    actionLabel: "Entrar na Federação",
    topAccentBar:
      "bg-linear-to-r from-primary via-primary/70 to-transparent opacity-80 group-hover:opacity-100",
    leftAccentBar: "bg-primary shadow-[0_0_12px_var(--primary)]",
    cardHover:
      "hover:border-primary/45 hover:shadow-[0_0_28px_color-mix(in_srgb,var(--primary)_12%,transparent)]",
    glowBg: "bg-primary/10",
    badgeClass: "bg-primary/15 text-primary border-primary/40",
    emblemBorder: "border-primary/35",
    emblemFallback: "text-primary bg-primary/10",
    titleHover: "group-hover:text-primary",
    ctaClass:
      "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_22%,transparent)]",
    progressBar: "bg-primary",
    isUnavailable: false,
    isPending: false,
  },
  request: {
    label: "Sob Aprovação",
    actionLabel: "Solicitar Entrada",
    topAccentBar:
      "bg-linear-to-r from-secondary via-secondary/70 to-transparent opacity-75 group-hover:opacity-100",
    leftAccentBar: "bg-secondary shadow-[0_0_12px_var(--secondary)]",
    cardHover:
      "hover:border-secondary/45 hover:shadow-[0_0_28px_color-mix(in_srgb,var(--secondary)_12%,transparent)]",
    glowBg: "bg-secondary/10",
    badgeClass: "bg-secondary/15 text-secondary border-secondary/40",
    emblemBorder: "border-secondary/35",
    emblemFallback: "text-secondary bg-secondary/10",
    titleHover: "group-hover:text-secondary",
    ctaClass:
      "bg-secondary/15 text-secondary border border-secondary/40 hover:bg-secondary hover:text-secondary-foreground",
    progressBar: "bg-secondary",
    isUnavailable: false,
    isPending: false,
  },
  pending: {
    label: "Pedido Enviado",
    actionLabel: "Aguardando Aprovação",
    topAccentBar:
      "bg-linear-to-r from-quaternary via-quaternary/70 to-transparent opacity-80 group-hover:opacity-100",
    leftAccentBar: "bg-quaternary shadow-[0_0_12px_var(--quaternary)]",
    cardHover:
      "hover:border-quaternary/45 hover:shadow-[0_0_28px_color-mix(in_srgb,var(--quaternary)_12%,transparent)]",
    glowBg: "bg-quaternary/10",
    badgeClass: "bg-quaternary/15 text-quaternary border-quaternary/40",
    emblemBorder: "border-quaternary/35",
    emblemFallback: "text-quaternary bg-quaternary/10",
    titleHover: "group-hover:text-quaternary",
    ctaClass:
      "bg-quaternary/15 text-quaternary border border-quaternary/35 hover:bg-quaternary/25 hover:text-quaternary disabled:opacity-100",
    progressBar: "bg-quaternary",
    isUnavailable: false,
    isPending: true,
  },
  full: {
    label: "Lotada",
    actionLabel: "Vagas Esgotadas",
    topAccentBar:
      "bg-linear-to-r from-destructive via-destructive/60 to-transparent opacity-70",
    leftAccentBar: "bg-destructive shadow-[0_0_12px_var(--destructive)]",
    cardHover: "hover:border-border",
    glowBg: "bg-destructive/8",
    badgeClass: "bg-destructive/15 text-destructive border-destructive/35",
    emblemBorder: "border-destructive/30",
    emblemFallback: "text-destructive bg-destructive/10",
    titleHover: "",
    ctaClass:
      "bg-muted/70 text-muted-foreground border border-border/70 hover:bg-muted/70 hover:text-muted-foreground disabled:opacity-100",
    progressBar: "bg-destructive",
    isUnavailable: true,
    isPending: false,
  },
  closed: {
    label: "Fechada",
    actionLabel: "Filiação Fechada",
    topAccentBar:
      "bg-linear-to-r from-destructive via-destructive/60 to-transparent opacity-70",
    leftAccentBar: "bg-destructive shadow-[0_0_12px_var(--destructive)]",
    cardHover: "hover:border-border",
    glowBg: "bg-destructive/8",
    badgeClass: "bg-destructive/15 text-destructive border-destructive/35",
    emblemBorder: "border-destructive/30",
    emblemFallback: "text-destructive bg-destructive/10",
    titleHover: "",
    ctaClass:
      "bg-muted/70 text-muted-foreground border border-border/70 hover:bg-muted/70 hover:text-muted-foreground disabled:opacity-100",
    progressBar: "bg-destructive",
    isUnavailable: true,
    isPending: false,
  },
};

export function getAdmissionGuidance(
  status: FederationEffectiveStatus,
  reopensAt?: string,
  clubAssignment?: ClubAssignmentPolicy,
): { title: string; description: string } {
  switch (status) {
    case "open": {
      if (clubAssignment?.mode === "club_draw") {
        return {
          title: "Filiação aberta • Sorteio de clubes no lobby",
          description:
            "Ao entrar na federação, você confirma presença no Lobby de Pré-Temporada e aguarda o sorteio auditável por seed para receber seu clube.",
        };
      }
      if (clubAssignment?.mode === "admin_assign") {
        return {
          title: "Filiação aberta • Clube atribuído pela comissão",
          description: clubAssignment.allowPreferenceList
            ? "Ao entrar, indique até 3 clubes em ordem de preferência (ou qualquer clube livre) para a comissão confirmar seu vínculo."
            : "Ao entrar na federação, a comissão organizadora vinculará um clube disponível à sua conta.",
        };
      }
      return {
        title: clubAssignment?.hidePreDrawnRoster
          ? "Filiação imediata • Escolha livre às cegas"
          : "Filiação com entrada imediata",
        description: clubAssignment?.hidePreDrawnRoster
          ? "Ao entrar, você escolhe seu clube livre na tela de vínculo; o elenco pré-sorteado é revelado somente após confirmar o comando."
          : "As inscrições estão abertas. Ao confirmar sua entrada, você já poderá escolher um clube livre na tela intermediária e participar da temporada atual.",
      };
    }
    case "request":
      return {
        title: "Filiação mediante aprovação da comissão",
        description:
          clubAssignment?.mode === "admin_assign" &&
          clubAssignment.allowPreferenceList
            ? "Acesse o lobby de vínculo para indicar até 3 clubes preferidos e enviar sua solicitação à comissão organizadora."
            : "Envie sua solicitação para avaliação dos administradores da federação. O vínculo ao clube e o acesso ao painel são liberados conforme a dinâmica da liga.",
      };
    case "pending":
      return {
        title: "Solicitação em análise",
        description:
          "Seu pedido já foi registrado junto à moderação desta federação. Você pode acompanhar o status do vínculo ou navegar em modo leitura enquanto aguarda.",
      };
    case "full":
      return clubAssignment?.allowWaitlistWhenFull
        ? {
            title: "Clubes ocupados • Fila de espera disponível",
            description:
              "Todos os clubes desta temporada já possuem técnico, mas você pode entrar na fila de espera FIFO para assumir a próxima vaga aberta.",
          }
        : {
            title: "Capacidade máxima atingida",
            description:
              "Todos os clubes desta temporada já estão ocupados. Acompanhe a liberação de vagas por inatividade ou o início do próximo ciclo.",
          };
    case "closed":
      return {
        title: "Janela de filiação fechada",
        description: reopensAt
          ? `A entrada de novos técnicos está pausada no momento, com previsão de reabertura em ${reopensAt}.`
          : "A entrada de novos técnicos está temporariamente pausada pelos organizadores da federação.",
      };
  }
}

export function getWaitlistActionVisual() {
  return {
    label: "Entrar na Fila de Espera",
    icon: <Users className="size-4 shrink-0" aria-hidden="true" />,
    ctaClass:
      "bg-quaternary/15 text-quaternary border border-quaternary/40 hover:bg-quaternary hover:text-background",
  };
}

export function renderFederationStatusIcon(status: FederationEffectiveStatus) {
  switch (status) {
    case "open":
      return (
        <span
          aria-hidden="true"
          className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse shadow-[0_0_8px_var(--primary)]"
        />
      );
    case "request":
      return <Shield className="size-3 shrink-0" aria-hidden="true" />;
    case "pending":
      return <Clock className="size-3 shrink-0" aria-hidden="true" />;
    case "full":
    case "closed":
      return <Lock className="size-3 shrink-0" aria-hidden="true" />;
  }
}

export function renderFederationActionIcon(status: FederationEffectiveStatus) {
  switch (status) {
    case "open":
      return <Rocket className="size-4 shrink-0" aria-hidden="true" />;
    case "request":
      return <Send className="size-4 shrink-0" aria-hidden="true" />;
    case "pending":
      return <Clock className="size-4 shrink-0" aria-hidden="true" />;
    case "full":
    case "closed":
      return <Lock className="size-4 shrink-0" aria-hidden="true" />;
  }
}
