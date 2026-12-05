const {test} = require("node:test");
const assert = require("node:assert/strict");
const {calculateMatchCandidate} =
  require("../lib/services/match-candidate-calculator");
const {parseMatchCandidates} =
  require("../lib/services/match-data-service");
const {selectCandidates} =
  require("../lib/services/match-candidate-selection");
const {makeCandidate, makeMatchRow} = require("./support");

test("calculates fair probability, expected value, and quarter Kelly", () => {
  const result = calculateMatchCandidate("League", "20:00", "Home - Away",
    "1", [0.6, 0.2, 0.2], [2.2, 3.3, 3.4], undefined);
  assert.ok(result);
  assert.ok(Math.abs(result.expectedValue - 0.32) < 1e-12);
  assert.ok(result.kelly > 0);
  assert.equal(result.fullTimeResult, undefined);
  assert.equal(calculateMatchCandidate("League", "20:00", "", "1",
    [0.6, 0.2, 0.2], [2.2, 3.3, 3.4], undefined), undefined);
  assert.equal(calculateMatchCandidate("L", "20:00", "M", "1",
    [0.6, 0.2, 0.2], [1, 3, 4], undefined), undefined);
  assert.equal(calculateMatchCandidate("L", "20:00", "M", "1X",
    [0.6, 0.2, 0.2], [2, 3, 4], undefined), undefined);
  assert.equal(calculateMatchCandidate("L", "20:00", "M", "1",
    [NaN, 0.2, 0.2], [2, 3, 4], undefined), undefined);
  assert.equal(calculateMatchCandidate("L", "20:00", "M", "1",
    [], [2, 3, 4], undefined), undefined);
  assert.equal(calculateMatchCandidate("L", "20:00", "M", "1",
    [0.6, 0.2, 0.2], [], undefined), undefined);
});

test("parses candidate rows and excludes settled matches", () => {
  const html = makeMatchRow() + makeMatchRow("2:1");
  const candidates = parseMatchCandidates(html);
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].league, "League");
  assert.equal(candidates[0].kickoffTime, "20:00");
  assert.equal(candidates[0].tip, "1");
  assert.deepEqual(parseMatchCandidates("<table></table>"), []);
  assert.deepEqual(parseMatchCandidates(
    "<tr style=\"background-color:#EFEFEF\"><td>short row</td></tr>"
  ), []);
});

test("selects qualifiers or the five closest fallback candidates", () => {
  const qualified = makeCandidate();
  const second = makeCandidate({expectedValue: 0.4});
  assert.deepEqual(selectCandidates([qualified, second]).qualified,
    [second, qualified]);
  const fallback = Array.from({length: 7}, (_, index) =>
    makeCandidate({expectedValue: 0, averageOdds: 1.5, probability: 0.3,
      match: `Match ${index}`})
  );
  const selection = selectCandidates(fallback);
  assert.deepEqual(selection.qualified, []);
  assert.equal(selection.selected.length, 5);
  assert.equal(selection.selected[0].match, "Match 0");
});
