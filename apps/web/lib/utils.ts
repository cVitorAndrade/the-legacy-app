import { PlayerRating, PositionCategory } from "../types/players";

export const getRatingTextColor = (rating: number) => {
  if (rating >= 90) return "text-rating-elite";
  if (rating >= 80) return "text-rating-great";
  if (rating >= 75) return "text-rating-good";
  return "text-rating-common";
};

export const getProgressColorClass = (rating: number) => {
  if (rating >= 90) return "[&>div]:bg-rating-elite";
  if (rating >= 80) return "[&>div]:bg-rating-great";
  if (rating >= 75) return "[&>div]:bg-rating-good";
  return "[&>div]:bg-rating-common";
};

type PlayerPositionStyle = {
  bg: string;
  text: string;
  border: string;
};

export const getPlayerPositionStyle = (
  position: string,
): PlayerPositionStyle => {
  const midfield = ["CMF", "DMF", "AMF", "LMF", "RMF"];
  const forward = ["CF", "SS", "LWF", "RWF"];
  const defender = ["SW", "CB", "LB", "RB", "LWB", "RWB", "SWB"];
  const goalkeeper = ["GK"];

  if (midfield.includes(position)) {
    return {
      bg: "bg-pos-midfielder/25",
      border: "border-pos-midfielder",
      text: "text-pos-midfielder",
    };
  }

  if (forward.includes(position)) {
    return {
      bg: "bg-pos-forward/15",
      border: "border-pos-forward",
      text: "text-pos-forward",
    };
  }

  if (defender.includes(position)) {
    return {
      bg: "bg-pos-defender/25",
      border: "border-pos-defender",
      text: "text-pos-defender",
    };
  }

  if (goalkeeper.includes(position)) {
    return {
      bg: "bg-pos-goalkeeper/25",
      border: "border-pos-goalkeeper",
      text: "text-pos-goalkeeper",
    };
  }

  return {
    bg: "bg-muted",
    text: "text-muted-foreground",
    border: "",
  };
};

type RatingStyle = {
  bg: string;
  border: string;
  text: string;
};

export const getRatingStyle = (overall: number): RatingStyle => {
  if (overall >= 90)
    return {
      text: "text-rating-elite",
      bg: "bg-rating-elite",
      border: "border-rating-elite",
    };

  if (overall >= 80)
    return {
      text: "text-rating-great",
      bg: "bg-rating-great",
      border: "border-rating-great",
    };

  if (overall >= 75)
    return {
      text: "text-rating-good",
      bg: "bg-rating-good",
      border: "border-rating-good",
    };

  return {
    text: "text-rating-common",
    bg: "bg-rating-common",
    border: "border-rating-common",
  };
};

export const getRating = (overall: number): PlayerRating => {
  if (overall >= 90) return "elite";
  if (overall >= 80) return "great";
  if (overall >= 75) return "good";

  return "common";
};

const POSITION_MAP: Record<string, PositionCategory> = {
  GK: "GK",
  SW: "DEF",
  CB: "DEF",
  RB: "DEF",
  LB: "DEF",
  RWB: "DEF",
  LWB: "DEF",
  SWB: "DEF",
  DMF: "MID",
  CMF: "MID",
  AMF: "MID",
  RMF: "MID",
  LMF: "MID",
  LWF: "FWD",
  RWF: "FWD",
  SS: "FWD",
  CF: "FWD",
};

export const getPositionCategory = (label: string): PositionCategory => {
  const normalized = label.trim().toUpperCase();
  return POSITION_MAP[normalized] ?? "FWD";
};
