import type {MatchAnalysisEstimate} from "../models/match-analysis-estimate";

const MAX_EXPECTED_GOALS = 5;

/**
 * @param {string} text Generated response text.
 * @return {MatchAnalysisEstimate} Validated analysis estimate.
 */
export function parseMatchAnalysis(text: string): MatchAnalysisEstimate {
  let result: unknown;
  try {
    result = JSON.parse(text);
  } catch {
    throw new Error("Analysis provider returned invalid JSON");
  }
  if (typeof result !== "object" || result === null) {
    throw new Error("Analysis provider returned an invalid analysis");
  }

  const analysis = result as Record<string, unknown>;
  const xgHome = analysis.xg_casa;
  const xgAway = analysis.xg_fora;
  const summary = analysis.contexto_resumo;
  const parsedOutcome = analysis.resultado;
  if (typeof xgHome !== "number" || !Number.isFinite(xgHome) ||
    xgHome <= 0 || xgHome > MAX_EXPECTED_GOALS ||
    typeof xgAway !== "number" || !Number.isFinite(xgAway) ||
    xgAway <= 0 || xgAway > MAX_EXPECTED_GOALS ||
    typeof summary !== "string" || !summary.trim() ||
    typeof parsedOutcome !== "object" || parsedOutcome === null) {
    throw new Error("Analysis provider returned an invalid analysis");
  }

  const outcome = parsedOutcome as Record<string, unknown>;
  const homeWin = outcome.prob_casa;
  const draw = outcome.prob_empate;
  const awayWin = outcome.prob_fora;
  const probableResults = outcome.resultados_provaveis;
  if (typeof homeWin !== "number" || !Number.isFinite(homeWin) ||
    homeWin < 0 || homeWin > 1 ||
    typeof draw !== "number" || !Number.isFinite(draw) ||
    draw < 0 || draw > 1 ||
    typeof awayWin !== "number" || !Number.isFinite(awayWin) ||
    awayWin < 0 || awayWin > 1 ||
    Math.abs(homeWin + draw + awayWin - 1) > 0.01 ||
    !Array.isArray(probableResults) || probableResults.length !== 3) {
    throw new Error("Analysis provider returned invalid outcome probabilities");
  }

  const likelyResults = probableResults.map((item) => {
    if (typeof item !== "object" || item === null) {
      throw new Error("Analysis provider returned an invalid probable result");
    }
    const result = item as Record<string, unknown>;
    if (typeof result.placar !== "string" ||
      !/^\d+-\d+$/.test(result.placar) ||
      typeof result.prob !== "number" || !Number.isFinite(result.prob) ||
      result.prob < 0 || result.prob > 1) {
      throw new Error("Analysis provider returned an invalid probable result");
    }
    return {score: result.placar, probability: result.prob};
  });

  return {
    xgHome,
    xgAway,
    modelProbabilities: [homeWin, draw, awayWin],
    likelyResults,
    summary: summary.trim(),
  };
}
