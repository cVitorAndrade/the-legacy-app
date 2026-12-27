/**
 * Funções puras padronizadas de cálculo e formatação de Overall (OVR).
 * Regra: SQD-OVR-01, T01-07, ADR 0008 — precisão única de 1 casa decimal (`toFixed(1)`),
 * separando `Top 11` (Draft/Sorteio) de `XI Titular` (11 titulares reais do Plano A em `/squad`).
 */
import { STARTERS_COUNT } from "../constants";

/**
 * Arredonda média de OVR para 1 casa decimal (`half_up` para positivos).
 */
export function roundOverallDecimal(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const rounded = Math.round(value * 10) / 10;
  return rounded === 0 ? 0 : rounded;
}

/**
 * Formata média de OVR com exatamente 1 casa decimal (`toFixed(1)`).
 * Padrão pt-BR com vírgula por default, ou ponto quando `locale === 'en'`.
 */
export function formatOverallDecimal(
  value: number,
  locale: "pt-BR" | "en" = "pt-BR",
): string {
  const fixed = roundOverallDecimal(value).toFixed(1);
  return locale === "pt-BR" ? fixed.replace(".", ",") : fixed;
}

/**
 * Calcula a média de OVR com 1 casa decimal sobre uma lista de OVRs.
 * Retorna `null` para lista vazia.
 */
export function calculateAverageOverall(
  overalls: readonly number[],
): number | null {
  if (overalls.length === 0) {
    return null;
  }
  let sum = 0;
  let validCount = 0;
  for (const ovr of overalls) {
    if (Number.isFinite(ovr)) {
      sum += ovr;
      validCount += 1;
    }
  }
  if (validCount === 0) {
    return null;
  }
  return roundOverallDecimal(sum / validCount);
}

/**
 * Calcula a média `"Top 11"` (até 11 maiores OVRs do elenco, sem exigir formação tática).
 * Usada no Draft e Sorteio de Clubes antes de existir `SquadGamePlan`.
 * Regra: SQD-OVR-01, T01-07.
 */
export function calculateTopElevenAverageOverall(
  overalls: readonly number[],
): number | null {
  const valid = overalls.filter((value) => Number.isFinite(value));
  if (valid.length === 0) {
    return null;
  }
  const top = [...valid].sort((a, b) => b - a).slice(0, STARTERS_COUNT);
  return calculateAverageOverall(top);
}

/**
 * Calcula a média `"XI Titular"` sobre os OVRs naturais dos 11 titulares reais do Plano A (`/squad`).
 * Mantida estritamente separada de penalidades/adaptação tática.
 * Regra: SQD-OVR-01, T01-07.
 */
export function calculateStartingElevenAverageOverall(
  starterNaturalOveralls: readonly number[],
): number | null {
  const starters = starterNaturalOveralls
    .filter((value) => Number.isFinite(value))
    .slice(0, STARTERS_COUNT);
  return calculateAverageOverall(starters);
}
