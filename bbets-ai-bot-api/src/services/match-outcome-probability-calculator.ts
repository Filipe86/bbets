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
 * @param {number} homeXg Expected home goals.
 * @param {number} awayXg Expected away goals.
 * @return {[number, number, number]} Home, draw, and away probabilities.
 */
export function calculateOutcomeProbabilities(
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
