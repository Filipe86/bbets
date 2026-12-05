import type {MatchAnalysisReport} from "../models/match-analysis-report";
import {formatMatchReport} from "./match-report-formatter";

/**
 * Converts a domain analysis report to presentation text.
 * @param {MatchAnalysisReport} report Match analysis results.
 * @return {string} Formatted output.
 */
export function formatAnalysisReport(report: MatchAnalysisReport): string {
  if (report.matches.length === 0) {
    return "Nenhum jogo por finalizar disponível para análise.";
  }
  const heading = report.qualified ?
    "Jogos que cumprem os critérios:" :
    "Nenhum jogo cumpre todos os critérios. Os 5 mais próximos:";
  return `${heading}\n\n${report.matches.map(({match, analysis}) =>
    formatMatchReport(match, analysis)
  ).join("\n\n")}`;
}
