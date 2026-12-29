"use client";

import type { FederationClub } from "../draft-setup-types";
import { columns } from "./column";
import { ClubSelectionDataTable } from "./data-table";

interface ClubSelectionTableProps {
  clubs: FederationClub[];
  selectedClubIds: string[];
  isLoading?: boolean;
  onSelectedClubIdsChange: (clubIds: string[]) => void;
}

function getClubRowId(row: FederationClub): string {
  return row.id;
}

export function ClubSelectionTable({
  clubs,
  selectedClubIds,
  isLoading = false,
  onSelectedClubIdsChange,
}: ClubSelectionTableProps) {
  return (
    <ClubSelectionDataTable
      columns={columns}
      data={clubs}
      selectedRowIds={selectedClubIds}
      isLoading={isLoading}
      onSelectedRowIdsChange={onSelectedClubIdsChange}
      getRowId={getClubRowId}
    />
  );
}
