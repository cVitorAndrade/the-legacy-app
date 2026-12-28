"use client";

import type { PositionFilterCategory } from "../draft-setup-types";
import { columns, type Player } from "./columns";
import { DataTable } from "./data-table";

interface PlayerSelectionTableProps {
  players: Player[];
  selectedPlayerIds: string[];
  isLoading?: boolean;
  positionCategoryFilter: PositionFilterCategory;
  overallRangeFilter: [number | undefined, number | undefined] | null;
  filterResetNonce: number;
  onSelectedPlayerIdsChange: (playerIds: string[]) => void;
  onPositionCategoryFilterChange: (category: PositionFilterCategory) => void;
  onOverallRangeFilterChange: (
    range: [number | undefined, number | undefined] | null,
  ) => void;
}

export function PlayerSelectionTable({
  players,
  selectedPlayerIds,
  isLoading = false,
  positionCategoryFilter,
  overallRangeFilter,
  filterResetNonce,
  onSelectedPlayerIdsChange,
  onPositionCategoryFilterChange,
  onOverallRangeFilterChange,
}: PlayerSelectionTableProps) {
  return (
    <DataTable
      columns={columns}
      data={players}
      selectedPlayerIds={selectedPlayerIds}
      isLoading={isLoading}
      positionCategoryFilter={positionCategoryFilter}
      overallRangeFilter={overallRangeFilter}
      filterResetNonce={filterResetNonce}
      onSelectedPlayerIdsChange={onSelectedPlayerIdsChange}
      onPositionCategoryFilterChange={onPositionCategoryFilterChange}
      onOverallRangeFilterChange={onOverallRangeFilterChange}
    />
  );
}
