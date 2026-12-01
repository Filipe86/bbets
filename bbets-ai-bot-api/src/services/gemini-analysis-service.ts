interface GeminiMatchAnalysis {
  xgHome: number;
  xgAway: number;
  probabilities: [number, number, number];
  summary: string;
}

interface GeminiApiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

const GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_MAX_XG = 5;
const MAX_GOALS = 12;
const HOME_ADVANTAGE = 0.35;
const DIXON_COLES_RHO = -0.1;

/**
 * @param {number} mean Expected goals.
 * @return {number[]} Poisson probabilities from zero to MAX_GOALS.
 */
function getPoissonProbabilities(mean: number): number[] {
  const probabilities = [Math.exp(-mean)];
  for (let goals = 1; goals <= MAX_GOALS; goals += 1) {
    const previous = probabilities[goals - 1];
    if (previous === undefined) {
      throw new Error("Unable to calculate Poisson probabilities");
    }
    probabilities.push(previous * mean / goals);
  }
  return probabilities;
}

/**
 * @param {number} homeXg Expected home goals from Gemini.
 * @param {number} awayXg Expected away goals from Gemini.
 * @return {[number, number, number]} Home win, draw, and away win
 *   probabilities.
 */
function calculateOutcomeProbabilities(
  homeXg: number,
  awayXg: number
): [number, number, number] {
  const homeGoals = getPoissonProbabilities(homeXg + HOME_ADVANTAGE);
  const awayGoals = getPoissonProbabilities(awayXg);
  let homeWin = 0;
  let draw = 0;
  let awayWin = 0;

  for (let home = 0; home < homeGoals.length; home += 1) {
    for (let away = 0; away < awayGoals.length; away += 1) {
      const homeProbability = homeGoals[home];
      const awayProbability = awayGoals[away];
      if (homeProbability === undefined || awayProbability === undefined) {
        continue;
      }

      let correction = 1;
      if (home === 0 && away === 0) {
        correction = 1 - homeGoals[1]! * awayGoals[1]! *
          DIXON_COLES_RHO / (homeGoals[0]! * awayGoals[0]!);
      } else if (home === 0 && away === 1) {
        correction = 1 + (homeGoals[1]! / homeGoals[0]!) * DIXON_COLES_RHO;
      } else if (home === 1 && away === 0) {
        correction = 1 + (awayGoals[1]! / awayGoals[0]!) * DIXON_COLES_RHO;
      } else if (home === 1 && away === 1) {
        correction = 1 - DIXON_COLES_RHO;
      }

      const probability = homeProbability * awayProbability * correction;
      if (home > away) {
        homeWin += probability;
      } else if (home === away) {
        draw += probability;
      } else {
        awayWin += probability;
      }
    }
  }

  const total = homeWin + draw + awayWin;
  if (!Number.isFinite(total) || total <= 0) {
    throw new Error("Unable to calculate match outcome probabilities");
  }
  return [homeWin / total, draw / total, awayWin / total];
}

/**
 * @param {string} text Gemini response text.
 * @return {{xgHome: number, xgAway: number, summary: string}}
 *   Validated model output.
 */
function parseGeminiAnalysis(text: string): {
  xgHome: number;
  xgAway: number;
  summary: string;
} {
  let result: unknown;
  try {
    result = JSON.parse(text);
  } catch {
    throw new Error("Gemini returned invalid JSON");
  }
  if (typeof result !== "object" || result === null) {
    throw new Error("Gemini returned an invalid analysis");
  }

  const analysis = result as Record<string, unknown>;
  const xgHome = analysis.xg_casa;
  const xgAway = analysis.xg_fora;
  const summary = analysis.contexto_resumo;
  if (typeof xgHome !== "number" || !Number.isFinite(xgHome) ||
    xgHome <= 0 || xgHome > GEMINI_MAX_XG ||
    typeof xgAway !== "number" || !Number.isFinite(xgAway) ||
    xgAway <= 0 || xgAway > GEMINI_MAX_XG ||
    typeof summary !== "string" || !summary.trim()) {
    throw new Error("Gemini returned an invalid analysis");
  }
  return {xgHome, xgAway, summary: summary.trim()};
}

/**
 * @param {string} homeTeam Home team name.
 * @param {string} awayTeam Away team name.
 * @param {string} league Competition name.
 * @param {string} apiKey Gemini API key.
 * @return {Promise<GeminiMatchAnalysis>} Gemini xG and calculated 1/X/2
 *   probabilities.
 */
export async function analyzeMatchWithGemini(
  homeTeam: string,
  awayTeam: string,
  league: string,
  apiKey: string
): Promise<GeminiMatchAnalysis> {
  if (!apiKey.trim()) {
    throw new Error("Gemini API key is not configured");
  }

  const prompt = [
    "És um analista estatístico profissional de futebol.",
    `Analisa ${homeTeam} vs ${awayTeam}, competição ${league}.`,
    `Considera os últimos 6 a 10 jogos, o xG de ${homeTeam} em casa,`,
    `o xG sofrido por ${awayTeam} fora, lesões e desgaste físico.`,
    "Estima o xG para este jogo específico e resume brevemente o contexto.",
    "Não inventes factos recentes se não os conseguires confirmar.",
    "Responde apenas JSON com xg_casa (número), xg_fora (número) e",
    "contexto_resumo (texto curto).",
  ].join(" ");

  let response: Response;
  try {
    response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
        `${GEMINI_MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{parts: [{text: prompt}]}],
          tools: [{google_search: {}}],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(30_000),
      }
    );
  } catch (error) {
    console.error("Gemini analysis request failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    throw new Error("Gemini analysis request failed");
  }

  if (!response.ok) {
    console.error("Gemini analysis returned an error", {
      status: response.status,
    });
    throw new Error("Gemini analysis returned an error");
  }

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    console.error("Gemini analysis returned invalid JSON", {
      status: response.status,
    });
    throw new Error("Gemini analysis returned invalid JSON");
  }

  if (typeof result !== "object" || result === null) {
    throw new Error("Gemini analysis returned an invalid response");
  }
  const candidates = (result as GeminiApiResponse).candidates;
  const text = candidates?.[0]?.content?.parts?.find(
    (part) => typeof part.text === "string"
  )?.text;
  if (text === undefined) {
    throw new Error("Gemini analysis did not contain text");
  }

  const analysis = parseGeminiAnalysis(text);
  return {
    ...analysis,
    probabilities: calculateOutcomeProbabilities(
      analysis.xgHome,
      analysis.xgAway
    ),
  };
}
