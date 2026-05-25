import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/ui/card";
import { ClubSelectionTable } from "./club-selection-table/club-selection-table";

export function FederationClubSelector() {
  return (
    <Card>
      <CardHeader className="p-4 flex flex-row justify-between items-center">
        <div>
          <CardTitle className="font-heading font-bold tracking-tight uppercase text-lg">
            Gestão de Equipes
          </CardTitle>
          <CardDescription className="font-medium">
            Defina os times vinculados à federação e selecione quais deles
            participarão das competições ativas.
          </CardDescription>
        </div>

        <div className="bg-card self-end w-fit px-6 py-3 border-l-2 border-primary">
          <div className="text-[10px] font-heading font-semibold uppercase tracking-widest text-muted-foreground">
            Clubes Selecionados
          </div>
          <div className="text-xl font-heading font-bold text-primary flex items-baseline gap-1">
            40{" "}
            <span className="text-sm font-medium text-muted-foreground">
              Clubes
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <ClubSelectionTable />
      </CardContent>
    </Card>
  );
}
