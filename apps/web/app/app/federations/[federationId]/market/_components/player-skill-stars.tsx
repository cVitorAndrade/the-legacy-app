import { Star } from "lucide-react";
import { Badge } from "@repo/ui/components/ui/badge";
import { PES6_SPECIAL_SKILL_MAP } from "../../../../../../lib/pes6-catalog";
import type { Pes6SpecialSkillId } from "../../../../../../types/pes6";

interface PlayerSkillStarsProps {
  skills: readonly Pes6SpecialSkillId[];
}

export function PlayerSkillStars({ skills }: PlayerSkillStarsProps) {
  return (
    <section
      aria-label="Habilidades especiais do jogador"
      className="rounded-xl border border-border/85 bg-card p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Estrelas Especiais (PES 6)
        </h3>
        <span className="font-mono text-[10px] font-bold text-quaternary tabular-nums">
          {skills.length} ativa{skills.length === 1 ? "" : "s"}
        </span>
      </div>

      {skills.length === 0 ? (
        <p className="font-sans text-xs text-muted-foreground">
          Este atleta não possui estrelas especiais desbloqueadas no momento.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {skills.map((skillId) => {
            const descriptor = PES6_SPECIAL_SKILL_MAP[skillId];
            const label = descriptor?.label ?? skillId;
            const description = descriptor?.description;

            return (
              <Badge
                key={skillId}
                title={description}
                className="flex w-fit items-center gap-1.5 border border-quaternary/45 bg-quaternary/12 px-2.5 py-1 font-heading text-[11px] font-bold text-quaternary hover:bg-quaternary/20"
              >
                <Star
                  className="size-3 shrink-0"
                  fill="currentColor"
                  aria-hidden="true"
                />
                <span>{label}</span>
              </Badge>
            );
          })}
        </div>
      )}
    </section>
  );
}
