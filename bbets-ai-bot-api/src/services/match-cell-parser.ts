import {getCellText} from "./html-text-parser";

/**
 * @param {string} cellHtml Match cell contents.
 * @return {string} League name.
 */
export function getLeague(cellHtml: string): string {
  const title = cellHtml.match(/<img\b[^>]*\btitle=["']([^"']+)["']/i)?.[1];
  return title ? getCellText(title) : "Campeonato indisponível";
}

/**
 * @param {string} cellHtml Kickoff time cell contents.
 * @return {string} Displayed kickoff time.
 */
export function getKickoffTime(cellHtml: string): string {
  const scriptTime = cellHtml.match(
    /mf_usertime\(\s*['"]([^'"]+)['"]\s*\)/i
  )?.[1];
  if (scriptTime) {
    return scriptTime;
  }
  const fallback = cellHtml.match(
    /<noscript\b[^>]*>([\s\S]*?)<\/noscript>/i
  )?.[1];
  return fallback ? getCellText(fallback) : "Hora indisponível";
}

/**
 * @param {string | undefined} cellHtml Full-time result cell contents.
 * @return {string | undefined} Valid score, if present.
 */
export function getFullTimeResult(
  cellHtml: string | undefined
): string | undefined {
  const score = getCellText(cellHtml ?? "");
  return /^\d+\s*:\s*\d+$/.test(score) ?
    score.replace(/\s+/g, "") : undefined;
}

/**
 * @param {string} score Validated full-time score.
 * @return {"1" | "X" | "2"} Outcome represented by the score.
 */
export function getOutcomeFromScore(score: string): "1" | "X" | "2" {
  const [home, away] = score.split(":").map(Number);
  if (home === undefined || away === undefined) {
    throw new Error("Invalid validated full-time score");
  }
  return home > away ? "1" : home === away ? "X" : "2";
}
