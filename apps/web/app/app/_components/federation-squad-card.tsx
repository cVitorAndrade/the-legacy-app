import Link from "next/link";
import { ArrowRight, Dices, Shirt, Star } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingStyle,
  getRatingTextColor,
} from "../../../lib/utils";
import type { UserFederationClubSummary } from "../federations/_shared/user-memberships";

interface FederationSquadCardProps {
  federationId: string;
  club: UserFederationClubSummary;
  patchLabel: string;
  isLiveDraftPending: boolean;
}

export function FederationSquadCard({
  federationId,
  club,
  patchLabel,
  isLiveDraftPending,
}: FederationSquadCardProps) {
  return (
    <section
      aria-label="Destaques do seu elenco"
      className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-5 py-4">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Shirt className="size-4 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
              Espinha Dorsal — {club.name}
            </h2>
          </div>
          <p className="font-sans text-xs text-muted-foreground">
            {isLiveDraftPending
              ? "Elenco aguardando escolhas da Sala de Draft desta temporada"
              : `${club.squadCount} atletas • Média OVR ${club.averageOvr?.toFixed(1) ?? "—"} • ${patchLabel}`}
          </p>
        </div>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 border-border/80 bg-background/70 px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary"
        >
          <Link href={`/app/federations/${federationId}/squad`}>
            <span>Central de Elenco</span>
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      <div className="p-5">
        {isLiveDraftPending ? (
          <div className="flex flex-col gap-3 rounded-xl border border-secondary/40 bg-secondary/10 p-4 text-xs text-secondary sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Dices className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <p className="font-sans leading-relaxed">
                Esta federação utiliza draft pós-deploy. O clube{" "}
                <strong className="text-foreground">{club.name}</strong> já está
                garantido — seus atletas serão listados aqui assim que a sala de
                draft for concluída.
              </p>
            </div>
            <Button
              asChild
              size="sm"
              className="h-8 shrink-0 gap-1.5 bg-primary px-3 font-heading text-[10px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              <Link href={`/app/federations/${federationId}/draft`}>
                <Dices className="size-3.5" aria-hidden="true" />
                <span>Ir para o Draft</span>
              </Link>
            </Button>
          </div>
        ) : club.highlightPlayers.length === 0 ? (
          <p className="font-sans text-xs text-muted-foreground">
            Nenhum atleta em destaque sincronizado ainda para este clube.
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3">
            {club.highlightPlayers.map((player) => {
              const posStyle = getPlayerPositionStyle(player.position);
              const ratingStyle = getRatingStyle(player.overall);
              // Regra: SQD-OVR-01 — escala completa 1..99 sem assumir piso fixo 50
              const barScale = Math.max(
                0.04,
                Math.min(1, player.overall / 99),
              );

              return (
                <li
                  key={player.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-border/70 bg-background/65 p-4 transition-colors hover:border-border"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase",
                            posStyle.bg,
                            posStyle.border,
                            posStyle.text,
                          )}
                        >
                          {player.position}
                        </span>
                        {player.isPreAllocated && (
                          <span className="inline-flex items-center gap-0.5 rounded-sm border border-quaternary/40 bg-quaternary/10 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase text-quaternary">
                            <Star className="size-2.5" aria-hidden="true" />
                            <span>Base</span>
                          </span>
                        )}
                      </div>
                      <p className="truncate font-heading text-sm font-black uppercase tracking-tight text-foreground">
                        {player.name}
                      </p>
                    </div>

                    <span
                      className={cn(
                        "font-heading text-2xl font-black leading-none tabular-nums",
                        getRatingTextColor(player.overall),
                      )}
                    >
                      {player.overall}
                    </span>
                  </div>

                  <div
                    aria-hidden="true"
                    className="h-1.5 w-full overflow-hidden rounded-full bg-card"
                  >
                    <div
                      className={cn(
                        "h-full w-full origin-left rounded-full",
                        ratingStyle.bg,
                      )}
                      style={{ transform: `scaleX(${barScale})` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
