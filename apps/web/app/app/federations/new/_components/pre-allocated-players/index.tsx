"use client";

import { Button } from "@repo/ui/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/ui/card";
import { Link, PlusCircle, Trash2 } from "lucide-react";
import { AllocatedPlayerCard } from "./allocated-player-card";
import { PreAllocatedPlayersEmptyState } from "./pre-allocated-players-empty-state";
import { CreatePlayerAllocationModal } from "./create-player-allocation-modal";

type PreAllocatedPlayer = {
  name: string;
  positions: string[];
  allocatedAt: string;
  overall: number;
};

const PRE_ALLOCATED_PLAYERS: PreAllocatedPlayer[] = [
  {
    name: "Alessandro Nesta",
    positions: ["CB", "LB"],
    allocatedAt: "AC Milan",
    overall: 94,
  },
  {
    name: "Camoranesi",
    positions: ["RMF"],
    allocatedAt: "Juventus",
    overall: 88,
  },
  {
    name: "Zidane",
    positions: ["AMF"],
    allocatedAt: "Real Madrid",
    overall: 95,
  },
  {
    name: "Buffon",
    positions: ["GK"],
    allocatedAt: "Juventus",
    overall: 96,
  },
  {
    name: "Wayne Rooney",
    positions: ["CF", "LWF"],
    allocatedAt: "Manchester United",
    overall: 91,
  },
  {
    name: "Arjen Robben",
    positions: ["CF", "LWF"],
    allocatedAt: "Chelsea",
    overall: 91,
  },
];

export function PreAllocatedPlayers() {
  return (
    <Card>
      <CardHeader className="p-4 flex flex-row gap-4 justify-between items-center">
        <div>
          <CardTitle className="font-heading font-bold tracking-tight uppercase text-lg">
            Alocação Direta de Jogadores
          </CardTitle>
          <CardDescription className="font-medium">
            Pule o sorteio geral para jogadores específicos. Vincule diretamente
            um atleta a uma equipe por qualquer critério desejado — seja por ser
            um ídolo do clube ou uma regra específica do campeonato.
          </CardDescription>
        </div>

        <div className="text-right">
          <CreatePlayerAllocationModal>
            <Button className="font-semibold font-heading">
              <PlusCircle /> Vincular Jogador
            </Button>
          </CreatePlayerAllocationModal>
        </div>
      </CardHeader>

      <CardContent className="grid grid-cols-3 gap-4 px-4">
        {PRE_ALLOCATED_PLAYERS.length === 0 ? (
          <PreAllocatedPlayersEmptyState />
        ) : (
          PRE_ALLOCATED_PLAYERS.map(
            ({ name, allocatedAt, overall, positions }, index) => (
              <AllocatedPlayerCard.Root key={index}>
                <AllocatedPlayerCard.Header>
                  <AllocatedPlayerCard.Info>
                    <AllocatedPlayerCard.Status
                      icon={<Link className="w-3 h-3" />}
                      targetName={allocatedAt}
                    >
                      Vinculado ao
                    </AllocatedPlayerCard.Status>

                    <AllocatedPlayerCard.Name>{name}</AllocatedPlayerCard.Name>
                  </AllocatedPlayerCard.Info>

                  <AllocatedPlayerCard.Overall value={overall} />
                </AllocatedPlayerCard.Header>

                <AllocatedPlayerCard.Footer>
                  <AllocatedPlayerCard.Positions>
                    {positions.map((pos) => (
                      <AllocatedPlayerCard.PositionBadge
                        key={pos}
                        position={pos}
                      />
                    ))}
                  </AllocatedPlayerCard.Positions>

                  <AllocatedPlayerCard.Action
                    title="Excluir vínculo"
                    onClick={() =>
                      console.log(`Removendo o jogador ${name}...`)
                    }
                  >
                    <Trash2 className="w-4 h-4" />
                  </AllocatedPlayerCard.Action>
                </AllocatedPlayerCard.Footer>
              </AllocatedPlayerCard.Root>
            ),
          )
        )}
      </CardContent>
    </Card>
  );
}
