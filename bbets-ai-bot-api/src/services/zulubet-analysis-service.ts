import {analyzeMatchWithGemini} from "./gemini-analysis-service";

interface MatchCandidate {
  league: string;
  kickoffTime: string;
  match: string;
  tip: string;
  probabilities: [number, number, number];
  allAverageOdds: [number, number, number];
  probability: number;
  fairProbability: number;
  overround: number;
  averageOdds: number;
  expectedValue: number;
  kelly: number;
  fullTimeResult?: string;
}

const ZULUBET_URL = "https://www.zulubet.com";
const MIN_EXPECTED_VALUE = 0.05;
const MIN_ODDS = 1.8;
const MIN_PROBABILITY = 0.55;
const KELLY_FRACTION = 0.25;
const MAX_PAGE_BYTES = 2 * 1024 * 1024;

/**
 * @param {string} value HTML cell contents.
 * @return {string} Readable text with common HTML entities decoded.
 */
function getCellText(value: string): string {
  return value
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(
      /&(#x[\da-f]+|#\d+|amp|nbsp|quot|apos|lt|gt);/gi,
      (entity, code) => {
        if (code[0] === "#") {
          const codePoint = code.charAt(1).toLowerCase() === "x" ?
            Number.parseInt(code.slice(2), 16) :
            Number.parseInt(code.slice(1), 10);
          return Number.isFinite(codePoint) && codePoint >= 0 &&
            codePoint <= 0x10ffff ?
            String.fromCodePoint(codePoint) : "";
        }

        const entities: {[key: string]: string} = {
          amp: "&",
          nbsp: " ",
          quot: "\"",
          apos: "'",
          lt: "<",
          gt: ">",
        };
        return entities[code.toLowerCase()] ?? entity;
      }
    )
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * @param {string} rowHtml HTML for one outer match row.
 * @return {string[]} Cell contents from the outer row only.
 */
function getOuterCells(rowHtml: string): string[] {
  const cells: string[] = [];
  const tags = /<\/?(td|tr)\b[^>]*>/gi;
  let rowDepth = 0;
  let cellDepth = 0;
  let cellStart = -1;
  let match: RegExpExecArray | null;

  while ((match = tags.exec(rowHtml)) !== null) {
    const tag = match[0];
    const isClosing = tag.startsWith("</");
    const tagName = match[1]?.toLowerCase();
    if (tagName === undefined) {
      continue;
    }

    if (tagName === "tr") {
      rowDepth += isClosing ? -1 : 1;
      continue;
    }

    if (!isClosing && rowDepth === 1 && cellDepth === 0) {
      cellStart = tags.lastIndex;
    }
    cellDepth += isClosing ? -1 : 1;
    if (isClosing && cellDepth === 0 && cellStart >= 0) {
      cells.push(rowHtml.slice(cellStart, match.index));
      cellStart = -1;
    }
  }

  return cells;
}

/**
 * @param {string} cellHtml Match cell contents.
 * @return {string} League name from the flag image's title.
 */
function getLeague(cellHtml: string): string {
  const title = cellHtml.match(/<img\b[^>]*\btitle=["']([^"']+)["']/i)?.[1];
  return title ? getCellText(title) : "Campeonato indisponível";
}

/**
 * @param {string} cellHtml Kickoff time cell contents.
 * @return {string} Kickoff time as displayed by Zulubet.
 */
function getKickoffTime(cellHtml: string): string {
  const scriptTime = cellHtml.match(
    /mf_usertime\(\s*['"]([^'"]+)['"]\s*\)/i
  )?.[1];
  if (scriptTime) {
    return scriptTime;
  }

  const fallbackTime = cellHtml.match(
    /<noscript\b[^>]*>([\s\S]*?)<\/noscript>/i
  )?.[1];
  return fallbackTime ? getCellText(fallbackTime) : "Hora indisponível";
}

/**
 * @param {string | undefined} cellHtml Full-time result cell contents.
 * @return {string | undefined} A valid full-time score, if present.
 */
function getFullTimeResult(cellHtml: string | undefined): string | undefined {
  const score = getCellText(cellHtml ?? "");
  return /^\d+\s*:\s*\d+$/.test(score) ?
    score.replace(/\s+/g, "") : undefined;
}

/**
 * @param {string} score Validated full-time score.
 * @return {"1" | "X" | "2"} Match outcome represented by the score.
 */
function getOutcomeFromScore(score: string): "1" | "X" | "2" {
  const [homeScore, awayScore] = score.split(":").map(Number);
  if (homeScore === undefined || awayScore === undefined) {
    throw new Error("Invalid validated full-time score");
  }
  if (homeScore > awayScore) {
    return "1";
  }
  return homeScore === awayScore ? "X" : "2";
}

/**
 * @param {string} html Zulubet page HTML.
 * @return {MatchCandidate[]} Matches with calculable single-outcome tips.
 */
export function parseZulubetMatches(html: string): MatchCandidate[] {
  const rowStarts = [...html.matchAll(
    /<tr\b[^>]*style=["']background-color:\s*#(?:EFEFEF|FFFFFF)["'][^>]*>/gi
  )];
  const matches: MatchCandidate[] = [];

  for (let index = 0; index < rowStarts.length; index += 1) {
    const rowStart = rowStarts[index]?.index;
    if (rowStart === undefined) {
      continue;
    }
    const rowEnd = rowStarts[index + 1]?.index ?? html.length;
    const cells = getOuterCells(html.slice(rowStart, rowEnd));
    if (cells.length < 12) {
      continue;
    }
    const cell = (cellIndex: number): string => cells[cellIndex] ?? "";

    const league = getLeague(cell(1));
    const kickoffTime = getKickoffTime(cell(0));
    const match = getCellText(cell(1)).replace(/\s*★+\s*$/, "");
    const tip = getCellText(cell(6)).toUpperCase();
    const fullTimeResult = getFullTimeResult(cells[12]);
    const outcomeIndex = ["1", "X", "2"].indexOf(tip);
    if (!match || outcomeIndex < 0) {
      continue;
    }

    const probabilities: [number, number, number] = [
      Number.parseFloat(getCellText(cell(3)).replace("%", "")) / 100,
      Number.parseFloat(getCellText(cell(4)).replace("%", "")) / 100,
      Number.parseFloat(getCellText(cell(5)).replace("%", "")) / 100,
    ];
    const allAverageOdds: [number, number, number] = [
      Number.parseFloat(getCellText(cell(9)).replace(",", ".")),
      Number.parseFloat(getCellText(cell(10)).replace(",", ".")),
      Number.parseFloat(getCellText(cell(11)).replace(",", ".")),
    ];
    if (probabilities.some((value) =>
      !Number.isFinite(value) || value <= 0 || value > 1
    ) || allAverageOdds.some((value) =>
      !Number.isFinite(value) || value <= 1
    )) {
      continue;
    }

    const probability = probabilities[outcomeIndex];
    const averageOdds = allAverageOdds[outcomeIndex];
    if (probability === undefined || averageOdds === undefined) {
      continue;
    }
    const impliedProbabilities = allAverageOdds.map((odds) => 1 / odds);
    const overround = impliedProbabilities.reduce(
      (total, impliedProbability) => total + impliedProbability,
      0
    ) - 1;
    const fairProbabilities = impliedProbabilities.map(
      (impliedProbability) => impliedProbability / (1 + overround)
    );
    const fairProbability = fairProbabilities[outcomeIndex];
    if (fairProbability === undefined || fairProbability <= 0) {
      continue;
    }
    const expectedValue =
      probability / (fairProbability * (1 + overround)) - 1;
    const fullKelly = expectedValue / (averageOdds - 1);
    const kelly = fullKelly * KELLY_FRACTION;
    matches.push({
      league,
      kickoffTime,
      match,
      tip,
      probabilities,
      allAverageOdds,
      probability,
      fairProbability,
      overround,
      averageOdds,
      expectedValue,
      kelly,
      ...(fullTimeResult === undefined ? {} : {fullTimeResult}),
    });
  }

  return matches;
}

/**
 * @param {MatchCandidate} candidate Candidate to compare to the thresholds.
 * @return {number} Normalized shortfall from the three selection thresholds.
 */
function getThresholdDistance(candidate: MatchCandidate): number {
  return Math.max(0, (MIN_EXPECTED_VALUE - candidate.expectedValue) /
    MIN_EXPECTED_VALUE) +
    Math.max(0, (MIN_ODDS - candidate.averageOdds) / MIN_ODDS) +
    Math.max(0, (MIN_PROBABILITY - candidate.probability) / MIN_PROBABILITY);
}

/**
 * @param {string} html Zulubet page HTML.
 * @param {string} geminiApiKey Gemini API key.
 * @return {string} Formatted analysis for Telegram.
 */
async function formatAnalysis(
  html: string,
  geminiApiKey: string
): Promise<string> {
  const matches = parseZulubetMatches(html);
  if (matches.length === 0) {
    throw new Error("Zulubet page contained no calculable single-outcome tips");
  }

  const qualified = matches
    .filter((match) => match.expectedValue > MIN_EXPECTED_VALUE &&
      match.averageOdds > MIN_ODDS &&
      match.probability > MIN_PROBABILITY)
    .sort((left, right) => right.expectedValue - left.expectedValue);
  const selected = qualified.length > 0 ? qualified :
    [...matches]
      .sort((left, right) =>
        getThresholdDistance(left) - getThresholdDistance(right) ||
        right.expectedValue - left.expectedValue
      )
      .slice(0, 5);

  const selectedWithGemini = await Promise.all(selected.map(async (match) => {
    const teams = match.match.split(/\s+-\s+/, 2);
    const homeTeam = teams[0]?.trim();
    const awayTeam = teams[1]?.trim();
    if (!homeTeam || !awayTeam) {
      throw new Error(`Unable to identify teams in match: ${match.match}`);
    }
    const gemini = await analyzeMatchWithGemini(
      homeTeam, awayTeam, match.league, geminiApiKey
    );
    return {...match, gemini};
  }));

  const heading = qualified.length > 0 ?
    "Jogos que cumprem os critérios:" :
    "Nenhum jogo cumpre todos os critérios. Os 5 mais próximos:";
  const lines = selectedWithGemini.map((match) => {
    const outcomeIndex = ["1", "X", "2"].indexOf(match.tip);
    const geminiTipProbability = match.gemini.probabilities[outcomeIndex];
    const meetsEv = match.expectedValue > MIN_EXPECTED_VALUE;
    const meetsOdds = match.averageOdds > MIN_ODDS;
    const meetsProbability = match.probability > MIN_PROBABILITY;
    const candidateStatus = meetsEv && meetsOdds && meetsProbability ?
      "✅ Candidato a entrada" : "⚠️ Não cumpre todos os critérios";
    const criterionStatus =
      `EV ${meetsEv ? "✅" : "❌"} | ` +
      `Odds ${meetsOdds ? "✅" : "❌"} | ` +
      `Prob. ${meetsProbability ? "✅" : "❌"}`;
    let fullTimeResult = "";
    if (match.fullTimeResult) {
      const outcome = getOutcomeFromScore(match.fullTimeResult);
      const indicator = match.tip === outcome ? "🟢" : "🔴";
      fullTimeResult = `\n${indicator} Resultado FT: ${match.fullTimeResult}`;
    }
    if (geminiTipProbability === undefined) {
      throw new Error("Gemini did not calculate the selected tip probability");
    }

    return `${candidateStatus}\n` +
      `🏆 ${match.league}\n` +
      `⏰ ${match.kickoffTime}\n` +
      `${match.match}\n` +
      `💡 Palpite: ${match.tip}${fullTimeResult}\n` +
      `💹 Odds: ${match.averageOdds.toFixed(2)}\n` +
      `📊 Prob. Zulubet: ${(match.probability * 100).toFixed(1)}% | ` +
      `Gemini: ${(geminiTipProbability * 100).toFixed(1)}%\n` +
      `📉 Prob. justa: ${(match.fairProbability * 100).toFixed(1)}%\n` +
      `📈 EV: ${(match.expectedValue * 100).toFixed(1)}% | ` +
      `Kelly 1/4: ${(match.kelly * 100).toFixed(1)}%\n` +
      `🤖 xG Gemini: ${match.gemini.xgHome.toFixed(2)} - ` +
      `${match.gemini.xgAway.toFixed(2)}\n` +
      `📝 ${match.gemini.summary}\n` +
      `${criterionStatus}`;
  });
  return `${heading}\n\n${lines.join("\n\n")}`;
}

/**
 * @param {Date} date Date to fetch from Zulubet.
 * @param {string} geminiApiKey Gemini API key.
 * @return {Promise<string>} All qualifying tips, or the closest matches.
 */
export async function analyzeMatchesForDate(
  date: Date = new Date(),
  geminiApiKey = ""
): Promise<string> {
  const [year, month, day] = date.toISOString().slice(0, 10).split("-");
  const datePath = `${day}-${month}-${year}`;
  let response: Response;
  try {
    response = await fetch(`${ZULUBET_URL}/tips-${datePath}.html`, {
      headers: {"Accept": "text/html"},
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    console.error("Zulubet page request failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    throw new Error("Zulubet page request failed");
  }

  if (!response.ok) {
    console.error("Zulubet page request returned an error", {
      status: response.status,
    });
    throw new Error("Zulubet page request returned an error");
  }

  const html = await response.text();
  if (new TextEncoder().encode(html).byteLength > MAX_PAGE_BYTES) {
    throw new Error("Zulubet page exceeded the maximum allowed size");
  }

  return formatAnalysis(html, geminiApiKey);
}
