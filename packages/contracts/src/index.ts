/**
 * @repo/contracts — Fonte única de contratos, enums, catálogos PES 6 e funções puras (ADR 0008).
 * Exclusivamente named exports.
 */

export * from "./constants";
export * from "./enums";
export * from "./api-errors";
export * from "./pes6/positions";
export * from "./pes6/attributes";
export * from "./pes6/tactics";
export * from "./pes6/growth-type";
export * from "./pes6/training-eligibility";
export * from "./pes6/aging-policy";
export * from "./domain/money";
export * from "./domain/overall";
export * from "./domain/competitions";
export * from "./domain/club-assignment";
export * from "./domain/club-draw";
export * from "./domain/match-reporting";
