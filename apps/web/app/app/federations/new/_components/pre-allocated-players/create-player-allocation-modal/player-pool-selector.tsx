import { cn } from "@repo/ui/lib/utils";
import { CheckCircle2, Search, Users } from "lucide-react";
import { Player } from "../../../../../../../types/players";
import { useMemo, useState } from "react";

interface PlayerPoolSelectorProps {
  selectedPlayerIds: string[];
  onTogglePlayer: (id: string) => void;
  players: Player[];
}

export function PlayerPoolSelector({
  selectedPlayerIds,
  onTogglePlayer,
  players,
}: PlayerPoolSelectorProps) {
  // 1. Estado para controlar o texto da busca
  const [searchTerm, setSearchTerm] = useState("");

  // 2. Filtro otimizado para não recalcular a cada renderização desnecessária
  const filteredPlayers = useMemo(() => {
    if (!searchTerm) return players;
    const lowerSearch = searchTerm.toLowerCase();

    return players.filter(
      (player) =>
        player.name.toLowerCase().includes(lowerSearch) ||
        player.country.toLowerCase().includes(lowerSearch), // Bônus: permite buscar por país também
    );
  }, [players, searchTerm]);

  return (
    <div className="bg-muted/10 border border-border/50 rounded-lg flex flex-col flex-1 min-h-0 md:overflow-hidden">
      {/* Cabeçalho do Pool (shrink-0) */}
      <div className="border-b border-border/40 p-3 sm:p-4 shrink-0 flex justify-between items-center bg-card/10">
        <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
          <Users className="w-5 h-5 text-primary" />
          Pool de Jogadores
        </h3>
        <span className="text-xs font-heading font-bold text-primary bg-primary/10 px-2 py-1 rounded-md">
          {selectedPlayerIds.length} Selecionado(s)
        </span>
      </div>

      {/* Input de Busca (shrink-0 para proteger a altura em telas pequenas) */}
      <div className="p-3 border-b border-border/40 shrink-0 bg-background/50">
        <div className="relative group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
          <input
            type="text"
            placeholder="Buscar por nome ou país..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-card/30 border border-border/50 rounded-md py-2 pl-9 pr-3 text-sm font-sans text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-all"
          />
        </div>
      </div>

      <div className="md:flex-1 overflow-y-auto h-60 md:h-auto md:min-h-0 p-3 scrollbar-thin">
        {filteredPlayers.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground space-y-2 opacity-60">
            <Search className="w-8 h-8 mb-2" />
            <p className="text-sm font-sans font-medium text-center">
              Nenhum jogador encontrado para &quot;{searchTerm}&quot;
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredPlayers.map((player) => (
              <button
                key={player.id}
                type="button"
                onClick={() => onTogglePlayer(player.id)}
                className={cn(
                  "w-full group flex items-center gap-3.5 py-2 px-3 bg-bento-card border rounded-md transition-all duration-300 text-left relative overflow-hidden",
                  selectedPlayerIds.find(
                    (selectedPlayerId) => player.id === selectedPlayerId,
                  )
                    ? "border-[#00fc40] bg-[#00fc40]/5 ring-1 ring-[#00fc40]/50"
                    : "border-border hover:bg-[#161a1c] hover:border-border/80",
                )}
              >
                {selectedPlayerIds.find(
                  (selectedPlayerId) => player.id === selectedPlayerId,
                ) && (
                  <div className="absolute top-2 right-2 text-[#00fc40] animate-in fade-in zoom-in duration-200">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                )}

                <img
                  alt={`Avatar de ${player.name}`}
                  src={player.imageUrl}
                  className={cn(
                    "w-12 h-12 rounded-md object-cover border border-border/50 transition-all duration-500 shrink-0",
                    selectedPlayerIds.find(
                      (selectedPlayerId) => player.id === selectedPlayerId,
                    )
                      ? "grayscale-0 opacity-100 scale-105"
                      : "grayscale opacity-80 group-hover:grayscale-0 group-hover:opacity-100 group-hover:scale-105",
                  )}
                />

                <div className="flex-1 flex justify-between items-center min-w-0">
                  <div className="flex flex-col justify-center">
                    <div className="flex items-baseline gap-2">
                      <h4
                        className={cn(
                          "text-base font-heading font-black uppercase truncate transition-colors",
                          selectedPlayerIds.find(
                            (selectedPlayerId) =>
                              player.id === selectedPlayerId,
                          )
                            ? "text-foreground"
                            : "text-foreground/90 group-hover:text-foreground",
                        )}
                      >
                        {player.name}
                      </h4>
                      <span className="text-[10px] font-heading font-bold text-muted-foreground uppercase tracking-widest">
                        {player.country}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 mt-1">
                      {player.positions.map((pos) => (
                        <span
                          key={pos.label}
                          className={cn(
                            "text-[10px] rounded-sm font-bold uppercase tracking-wider px-1.5 py-0.5 border font-heading",
                            pos.className,
                          )}
                        >
                          {pos.label}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col items-center justify-center shrink-0 pr-2">
                    <span
                      className={cn(
                        "text-2xl font-heading font-black leading-none tabular-nums tracking-tighter",
                        player.overall >= 85
                          ? "text-rating-great"
                          : "text-foreground/80",
                      )}
                    >
                      {player.overall}
                    </span>
                    <span className="text-[9px] font-heading font-bold text-muted-foreground uppercase tracking-widest mt-1">
                      OVR
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
