import type {MatchCandidate} from "../models/match-candidate";

const KELLY_FRACTION = 0.25;

/**
 * @param {string} league League name.
 * @param {string} kickoffTime Kickoff time.
 * @param {string} match Match names.
 * @param {string} tip Selected outcome.
 * @param {[number, number, number]} probabilities Outcome probabilities.
 * @param {[number, number, number]} odds Average odds.
 * @param {string | undefined} fullTimeResult Full-time result.
 * @return {MatchCandidate | undefined} Candidate, if values are usable.
 */
export function calculateMatchCandidate(
  league: string,
  kickoffTime: string,
  match: string,
  tip: string,
  probabilities: [number, number, number],
  odds: [number, number, number],
  fullTimeResult: string | undefined
): MatchCandidate | undefined {
  const outcomeIndex = ["1", "X", "2"].indexOf(tip);
  if (!match || outcomeIndex < 0 ||
    probabilities.some((value) =>
      !Number.isFinite(value) || value <= 0 || value > 1
    ) || odds.some((value) => !Number.isFinite(value) || value <= 1)) {
    return undefined;
  }

  const probability = probabilities[outcomeIndex];
  const averageOdds = odds[outcomeIndex];
  if (probability === undefined || averageOdds === undefined) {
    return undefined;
  }
  const implied = odds.map((value) => 1 / value);
  const overround = implied.reduce((sum, value) => sum + value, 0) - 1;
  const impliedProbability = implied[outcomeIndex];
  if (impliedProbability === undefined) {
    return undefined;
  }
  const fairProbability = impliedProbability / (1 + overround);
  if (!Number.isFinite(fairProbability) || fairProbability <= 0) {
    return undefined;
  }
  const expectedValue = probability / (fairProbability * (1 + overround)) - 1;
  return {
    league, kickoffTime, match, tip, probabilities, allAverageOdds: odds,
    probability, fairProbability, overround, averageOdds, expectedValue,
    kelly: expectedValue / (averageOdds - 1) * KELLY_FRACTION,
    ...(fullTimeResult === undefined ? {} : {fullTimeResult}),
  };
}
