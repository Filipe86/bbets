const {test} = require("node:test");
const assert = require("node:assert/strict");
const {MatchAnalysisCoordinator} =
  require("../lib/services/match-analysis-coordinator");
const {makeMatchRow} = require("./support");

test("coordinates empty, successful, and malformed match page results", async () => {
  const provider = {async analyzeMatch() {
    return {xgHome: 1};
  }};
  const empty = new MatchAnalysisCoordinator(
    {async fetchMatchPage() {
      return "";
    }}, provider
  );
  assert.deepEqual(await empty.analyzeMatchesForDate(new Date("2026-01-02")),
    {qualified: false, matches: []});
  assert.deepEqual(await empty.analyzeMatchesForDate(),
    {qualified: false, matches: []});
  let requestedDate;
  const coordinator = new MatchAnalysisCoordinator(
    {async fetchMatchPage(date) {
      requestedDate = date; return makeMatchRow();
    }},
    {async analyzeMatch(home, away, league, date) {
      assert.deepEqual([home, away, league, date],
        ["Home", "Away", "League", "2026-01-02"]);
      return {xgHome: 1.5};
    }}
  );
  const report = await coordinator.analyzeMatchesForDate(
    new Date("2026-01-02")
  );
  assert.equal(requestedDate.toISOString().slice(0, 10), "2026-01-02");
  assert.equal(report.matches.length, 1);
  const malformed = new MatchAnalysisCoordinator(
    {async fetchMatchPage() {
      return makeMatchRow().replace("Home - Away", "Solo");
    }},
    provider
  );
  await assert.rejects(malformed.analyzeMatchesForDate(new Date("2026-01-02")),
    /Unable to identify teams/);
});
