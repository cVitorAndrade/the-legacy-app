import { Club, columns } from "./column";
import { ClubSelectionDataTable } from "./data-table";

const data: Club[] = [
  {
    logoUrl: "https://img.sofascore.com/api/v1/team/1963/image",
    name: "Palmeiras",
    abbreviation: "PAL",
  },
  {
    logoUrl: "https://img.sofascore.com/api/v1/team/2829/image",
    name: "Real Madrid",
    abbreviation: "RMA",
  },
  {
    logoUrl: "https://img.sofascore.com/api/v1/team/2817/image",
    name: "Barcelona",
    abbreviation: "BAR",
  },
  {
    logoUrl: "https://img.sofascore.com/api/v1/team/2836/image",
    name: "Atlético de Madrid",
    abbreviation: "ATM",
  },
  {
    logoUrl: "https://img.sofascore.com/api/v1/team/17/image",
    name: "Manchester City",
    abbreviation: "MCI",
  },
  {
    logoUrl: "https://img.sofascore.com/api/v1/team/35/image",
    name: "Manchester United",
    abbreviation: "MUN",
  },
  {
    logoUrl: "https://img.sofascore.com/api/v1/team/44/image",
    name: "Liverpool",
    abbreviation: "LIV",
  },
  {
    logoUrl: "https://img.sofascore.com/api/v1/team/38/image",
    name: "Chelsea",
    abbreviation: "CHE",
  },
  {
    logoUrl: "https://img.sofascore.com/api/v1/team/42/image",
    name: "Arsenal",
    abbreviation: "ARS",
  },
  {
    logoUrl: "https://img.sofascore.com/api/v1/team/33/image",
    name: "Tottenham",
    abbreviation: "TOT",
  },
  {
    logoUrl: "https://img.sofascore.com/api/v1/team/2672/image",
    name: "Bayern Munich",
    abbreviation: "BAY",
  },
  {
    logoUrl: "https://img.sofascore.com/api/v1/team/2673/image",
    name: "Borussia Dortmund",
    abbreviation: "BVB",
  },
  {
    logoUrl: "https://img.sofascore.com/api/v1/team/2687/image",
    name: "Juventus",
    abbreviation: "JUV",
  },
  {
    logoUrl: "https://img.sofascore.com/api/v1/team/2697/image",
    name: "Inter Milan",
    abbreviation: "INT",
  },
  {
    logoUrl: "https://img.sofascore.com/api/v1/team/2692/image",
    name: "AC Milan",
    abbreviation: "MIL",
  },
  {
    logoUrl: "https://img.sofascore.com/api/v1/team/1644/image",
    name: "Paris Saint-Germain",
    abbreviation: "PSG",
  },
];

export function ClubSelectionTable() {
  return <ClubSelectionDataTable columns={columns} data={data} />;
}
