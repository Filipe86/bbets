import type {MatchCandidate} from "../models/match-candidate";
import {
  getFullTimeResult,
  getKickoffTime,
  getLeague,
} from "./match-cell-parser";
import {calculateMatchCandidate} from "./match-candidate-calculator";
import {getCellText, getOuterCells} from "./html-text-parser";

/**
 * @param {string} html Match-source page content.
 * @return {MatchCandidate[]} Matches with calculable single-outcome tips.
 */
export function parseMatchCandidates(html: string): MatchCandidate[] {
  const rows = [...html.matchAll(
    /<tr\b[^>]*style=["']background-color:\s*#(?:EFEFEF|FFFFFF)["'][^>]*>/gi
  )];
  const candidates: MatchCandidate[] = [];
  for (let index = 0; index < rows.length; index += 1) {
    const start = rows[index]?.index;
    if (start === undefined) {
      continue;
    }
    const end = rows[index + 1]?.index ?? html.length;
    const cells = getOuterCells(html.slice(start, end));
    if (cells.length < 12) {
      continue;
    }
    const cell = (cellIndex: number): string => cells[cellIndex] ?? "";
    const probabilities: [number, number, number] = [
      Number.parseFloat(getCellText(cell(3)).replace("%", "")) / 100,
      Number.parseFloat(getCellText(cell(4)).replace("%", "")) / 100,
      Number.parseFloat(getCellText(cell(5)).replace("%", "")) / 100,
    ];
    const odds: [number, number, number] = [
      Number.parseFloat(getCellText(cell(9)).replace(",", ".")),
      Number.parseFloat(getCellText(cell(10)).replace(",", ".")),
      Number.parseFloat(getCellText(cell(11)).replace(",", ".")),
    ];
    const candidate = calculateMatchCandidate(
      getLeague(cell(1)),
      getKickoffTime(cell(0)),
      getCellText(cell(1)).replace(/\s*★+\s*$/, ""),
      getCellText(cell(6)).toUpperCase(),
      probabilities,
      odds,
      getFullTimeResult(cells[12])
    );
    if (candidate && candidate.fullTimeResult === undefined) {
      candidates.push(candidate);
    }
  }
  return candidates;
}
