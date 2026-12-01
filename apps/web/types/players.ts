export interface PlayerPosition {
  label: string;
  className: string;
}

export interface Player {
  id: string;
  name: string;
  country: string;
  overall: number;
  positions: PlayerPosition[];
  imageUrl: string;
}

export type PositionCategory = "GK" | "DEF" | "MID" | "FWD";
export type PlayerRating = "common" | "good" | "great" | "elite";
