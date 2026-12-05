import type {MatchCandidate} from "../models/match-candidate";

const MIN_EXPECTED_VALUE = 0.05;
const MIN_ODDS = 1.8;
const MIN_PROBABILITY = 0.52;

/**
 * @param {MatchCandidate} candidate Candidate to compare to thresholds.
 * @return {number} Normalized shortfall from the selection thresholds.
 */
function getThresholdDistance(candidate: MatchCandidate): number {
  return Math.max(0, (MIN_EXPECTED_VALUE - candidate.expectedValue) /
    MIN_EXPECTED_VALUE) +
    Math.max(0, (MIN_ODDS - candidate.averageOdds) / MIN_ODDS) +
    Math.max(0, (MIN_PROBABILITY - candidate.probability) / MIN_PROBABILITY);
}

/**
 * @param {MatchCandidate[]} candidates Candidate matches.
 * @return {Object} Qualified candidates and selected candidates.
 */
export function selectCandidates(candidates: MatchCandidate[]) {
  const qualified = candidates
    .filter((match) => match.expectedValue > MIN_EXPECTED_VALUE &&
      match.averageOdds > MIN_ODDS &&
      match.probability > MIN_PROBABILITY)
    .sort((left, right) => right.expectedValue - left.expectedValue);
  const selected = qualified.length > 0 ? qualified :
    [...candidates]
      .sort((left, right) =>
        getThresholdDistance(left) - getThresholdDistance(right) ||
        right.expectedValue - left.expectedValue
      )
      .slice(0, 5);
  return {qualified, selected};
}
