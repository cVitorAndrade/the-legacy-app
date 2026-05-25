import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/ui/card";
import { PlayerSelectionTable } from "./player-selection-table/player-selection-table";

export function FederationPlayerSelector() {
  return (
    <Card className="border-border">
      <CardHeader className="p-4 flex flex-row justify-between items-center">
        <div>
          <CardTitle className="font-heading font-bold tracking-tight uppercase text-lg">
            Base de Jogadores do Sorteio
          </CardTitle>
          <CardDescription className="font-medium">
            Selecione os atletas que estarão disponíveis na roleta. É necessário
            atingir a cota mínima, sem limite máximo.
          </CardDescription>
        </div>

        <div className="bg-card self-end w-fit px-6 py-3 border-l-2 border-primary">
          <div className="text-[10px] font-heading font-semibold uppercase tracking-widest text-muted-foreground">
            Jogadores Selecionados
          </div>
          <div className="text-xl font-heading font-bold text-primary flex items-baseline gap-1">
            182{" "}
            <span className="text-sm font-medium text-muted-foreground">
              / mín. 440
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <PlayerSelectionTable />
      </CardContent>
    </Card>
  );
}
