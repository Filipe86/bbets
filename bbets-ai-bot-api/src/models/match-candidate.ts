export interface MatchCandidate {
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
