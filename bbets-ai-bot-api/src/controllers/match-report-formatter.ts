import type {MatchAnalysis} from "../models/match-analysis";
import type {MatchCandidate} from "../models/match-candidate";

/**
 * @param {string} score Validated full-time score.
 * @return {"1" | "X" | "2"} Outcome represented by the score.
 */
function getOutcomeFromScore(score: string): "1" | "X" | "2" {
  const [home, away] = score.split(":").map(Number);
  if (home === undefined || away === undefined) {
    throw new Error("Invalid validated full-time score");
  }
  return home > away ? "1" : home === away ? "X" : "2";
}

/**
 * @param {MatchCandidate} match Match candidate.
 * @param {MatchAnalysis} analysis Match analysis.
 * @return {string} Formatted candidate text.
 */
export function formatMatchReport(
  match: MatchCandidate,
  analysis: MatchAnalysis
): string {
  const outcomeIndex = ["1", "X", "2"].indexOf(match.tip);
  const tipProbability = analysis.probabilities[outcomeIndex];
  const [homeWin, draw, awayWin] = analysis.modelProbabilities;
  if (tipProbability === undefined) {
    throw new Error("Analysis did not calculate the selected tip probability");
  }
  const likelyResults = analysis.likelyResults.map(({score, probability}) =>
    `${score} (${(probability * 100).toFixed(1)}%)`
  ).join(", ");
  const meetsEv = match.expectedValue > 0.05;
  const meetsOdds = match.averageOdds > 1.8;
  const meetsProbability = match.probability > 0.52;
  const status = meetsEv && meetsOdds && meetsProbability ?
    "✅ Candidato a entrada" : "⚠️ Não cumpre todos os critérios";
  const criteria = `EV ${meetsEv ? "✅" : "❌"} | ` +
    `Odds ${meetsOdds ? "✅" : "❌"} | ` +
    `Prob. ${meetsProbability ? "✅" : "❌"}`;
  const result = match.fullTimeResult ?
    `\n${match.tip === getOutcomeFromScore(match.fullTimeResult) ?
      "🟢" : "🔴"} Resultado FT: ${match.fullTimeResult}` : "";
  return `${status}\n` +
    `🏆 ${match.league}\n⏰ ${match.kickoffTime}\n${match.match}\n` +
    `💡 Palpite: ${match.tip}${result}\n` +
    `💹 Odds: ${match.averageOdds.toFixed(2)}\n` +
    `📊 Prob. da fonte: ${(match.probability * 100).toFixed(1)}% | ` +
    `Model xG: ${(tipProbability * 100).toFixed(1)}%\n` +
    `🔮 Resultado previsto: Casa ${(homeWin * 100).toFixed(1)}% | ` +
    `Empate ${(draw * 100).toFixed(1)}% | ` +
    `Fora ${(awayWin * 100).toFixed(1)}%\n` +
    `🎯 Placares prováveis: ${likelyResults}\n` +
    `📉 Prob. justa: ${(match.fairProbability * 100).toFixed(1)}%\n` +
    `📈 EV: ${(match.expectedValue * 100).toFixed(1)}% | ` +
    `Kelly 1/4: ${(match.kelly * 100).toFixed(1)}%\n` +
    `🤖 xG: ${analysis.xgHome.toFixed(2)} - ` +
    `${analysis.xgAway.toFixed(2)}\n📝 ${analysis.summary}\n${criteria}`;
}
