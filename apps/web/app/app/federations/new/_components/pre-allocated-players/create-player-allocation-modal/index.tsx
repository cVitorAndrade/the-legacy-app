import { Button } from "@repo/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@repo/ui/components/ui/dialog";
import { ClipboardList } from "lucide-react";
import { ReactNode, useMemo } from "react";
import { TargetClubSelector } from "./target-club-selector";
import { PositionDistributionStats } from "./position-distribution-stats";
import { OverallDistributionStats } from "./overall-distribution-stats";
import { PlayerPoolSelector } from "./player-pool-selector";
import z from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { getPositionCategory, getRating } from "../../../../../../../lib/utils";
import { MOCK_PLAYERS } from "../../../../../../../mocks/player-allocation-pool";

interface PlayerPosition {
  label: string;
  className: string;
}

interface Player {
  id: string;
  name: string;
  country: string;
  overall: number;
  positions: PlayerPosition[];
  imageUrl: string;
}

const BASE_COMPOSITION = { GK: 1, DEF: 3, MID: 2, FWD: 2 }; //Vai vir do contexto. Informação vinda através das configurações definidas para sorteio
const MAX_COMPOSITION = { GK: 2, DEF: 5, MID: 4, FWD: 3 }; //Vai vir do contexto. Informação vinda através das configurações definidas para sorteio

const BASE_OVR_COMPOSITION = { common: 4, good: 3, great: 2, elite: 0 }; //Vai vir do contexto. Informação vinda através das configurações definidas para sorteio
const MAX_OVR_COMPOSITION = { common: 5, good: 4, great: 3, elite: 2 }; //Vai vir do contexto. Informação vinda através das configurações definidas para sorteio

const createPlayerAllocationSchema = z.object({
  selectedPlayers: z.array(z.string()),
  targetClub: z.string().min(1, "Clube alvo é obrigatório"),
});

type CreatePlayerAllocationFormData = z.infer<
  typeof createPlayerAllocationSchema
>;

interface CreatePlayerAllocationModalProps {
  children: ReactNode;
}

export function CreatePlayerAllocationModal({
  children,
}: CreatePlayerAllocationModalProps) {
  const { watch, setValue, handleSubmit } =
    useForm<CreatePlayerAllocationFormData>({
      resolver: zodResolver(createPlayerAllocationSchema),
      defaultValues: {
        selectedPlayers: [],
        targetClub: "",
      },
    });

  const selectedPlayerIds = watch("selectedPlayers");
  const selectedTeamId = watch("targetClub");

  const playersMap = useMemo(() => {
    return MOCK_PLAYERS.reduce(
      (acc, player) => {
        acc[player.id] = player;
        return acc;
      },
      {} as Record<string, Player>,
    );
  }, []);

  const selectionCounts = useMemo(() => {
    return selectedPlayerIds.reduce(
      (counts, id) => {
        const player = playersMap[id];
        if (player && player.positions.length > 0) {
          const category = getPositionCategory(player.positions[0].label);
          counts[category]++;
        }
        return counts;
      },
      { GK: 0, DEF: 0, MID: 0, FWD: 0 },
    );
  }, [selectedPlayerIds, playersMap]);

  const ovrSelectionCounts = useMemo(() => {
    return selectedPlayerIds.reduce(
      (counts, id) => {
        const player = playersMap[id];
        if (player) {
          const category = getRating(player.overall);
          counts[category]++;
        }
        return counts;
      },
      { common: 0, good: 0, great: 0, elite: 0 },
    );
  }, [selectedPlayerIds, playersMap]);

  const handleTogglePlayer = (id: string) => {
    if (!selectedTeamId) {
      console.log(
        "Bloqueio de Ação: É necessário selecionar um 'Clube Alvo' antes de escolher os jogadores.",
      );
      return;
    }

    const isSelecting = !selectedPlayerIds.includes(id);

    if (!isSelecting) {
      const updatedPlayers = selectedPlayerIds.filter((pId) => pId !== id);
      setValue("selectedPlayers", updatedPlayers);
      return;
    }

    const player = playersMap[id];


    if (player && player.positions.length > 0) {
      const category = getPositionCategory(player.positions[0].label);
      if (
        BASE_COMPOSITION[category] + selectionCounts[category] >=
        MAX_COMPOSITION[category]
      ) {
        console.log(
          `Regra infringida [POSIÇÃO]: O limite máximo da posição ${category} já foi atingido.`,
        );
        return;
      }
    }

    if (player) {
      const ovrCategory = getRating(player.overall);
      if (
        BASE_OVR_COMPOSITION[ovrCategory] + ovrSelectionCounts[ovrCategory] >=
        MAX_OVR_COMPOSITION[ovrCategory]
      ) {
        console.log(
          `Regra infringida [OVERALL]: O limite máximo da categoria ${ovrCategory} já foi atingido.`,
        );
        return;
      }
    }

    setValue("selectedPlayers", [...selectedPlayerIds, id]);
  };

  const handleTeamChange = (newTeamId: string) => {
    setValue("targetClub", newTeamId);
    setValue("selectedPlayers", []);
    console.log("Time alterado. Seleção de jogadores resetada.");
  };

  const onSubmit = (data: CreatePlayerAllocationFormData) => {
    console.log("Alocação enviada via React Hook Form:", data);
  };

return (
  <Dialog>
    <DialogTrigger asChild>{children}</DialogTrigger>

    <DialogContent className="max-w-5xl border-border p-0 shadow-2xl w-full flex flex-col md:max-h-[92dvh] overflow-hidden h-full">
      
      <form
        onSubmit={handleSubmit(onSubmit)}
        
        className="flex flex-col flex-1 min-h-0 md:overflow-hidden overflow-y-auto"
      >
        <DialogHeader className="p-3 sm:p-4 border-b border-border/50 bg-card/30 shrink-0">
          <DialogTitle className="font-heading font-black text-xl sm:text-2xl uppercase tracking-tight text-foreground">
            Criar Alocação Direta de Jogador
          </DialogTitle>
          <DialogDescription className="font-sans text-xs sm:text-sm font-medium text-muted-foreground mt-1">
            Selecione um ou mais atletas e a equipe de destino.
          </DialogDescription>
        </DialogHeader>

        {/* 2. Grid principal: Segue a mesma lógica responsiva */}
        <div className="grid grid-cols-1 md:grid-cols-[55%_1fr] gap-3 sm:gap-4 p-3 sm:p-4 flex-1 md:min-h-0 md:overflow-hidden">
          
          {/* LADO ESQUERDO: Pool + Clube Alvo */}
          <div className="flex flex-col h-full min-h-0 gap-3 sm:gap-4">
            <PlayerPoolSelector
              players={MOCK_PLAYERS}
              onTogglePlayer={handleTogglePlayer}
              selectedPlayerIds={selectedPlayerIds}
            />

            <TargetClubSelector
              value={selectedTeamId}
              onChange={handleTeamChange}
            />
          </div>

          {/* LADO DIREITO: Regras de Composição */}
          <div className="bg-muted/10 border border-border/50 rounded-lg h-full md:overflow-y-auto md:scrollbar-thin">
            <div className="p-3 sm:p-4 pb-8 flex flex-col gap-4">
              <div className="border-b border-border/40 pb-2">
                <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
                  <ClipboardList className="w-5 h-5 text-primary" />
                  Regras de Composição
                </h3>
              </div>

              <div className="flex flex-col space-y-4">
                <PositionDistributionStats selectionCounts={selectionCounts} />
                <OverallDistributionStats
                  ovrSelectionCounts={ovrSelectionCounts}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Rodapé Fixo no fluxo do form */}
        <DialogFooter className="p-3 sm:p-4 border-t border-border/50 bg-card/30 flex sm:justify-end gap-3 shrink-0">
          <DialogTrigger asChild>
            <Button variant="outline" className="font-semibold" type="button">
              Cancelar
            </Button>
          </DialogTrigger>

          <Button
            type="submit"
            disabled={selectedPlayerIds.length === 0 || !selectedTeamId}
            className="flex w-full md:w-fit items-center justify-center gap-2 px-5 py-2.5 bg-linear-to-br from-[#9cff93] to-[#00fc40] text-[#006413] font-sans font-black text-xs tracking-widest uppercase rounded-md hover:brightness-105 transition-all shadow-[0_0_15px_rgba(0,252,64,0.2)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
          >
            Criar Vínculo
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
);
}
