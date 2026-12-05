const {test} = require("node:test");
const assert = require("node:assert/strict");
const {parseMatchAnalysis} =
  require("../lib/repositories/gemini-analysis-response-parser");
const {buildMatchAnalysisPrompt} =
  require("../lib/repositories/gemini-analysis-prompt");
const {GeminiMatchAnalysisRepository} =
  require("../lib/repositories/gemini-match-analysis-repository");
const {calculateOutcomeProbabilities} =
  require("../lib/services/match-outcome-probability-calculator");
const {analyzeMatch} =
  require("../lib/services/match-analysis-calculation");
const {MatchAnalysisProviderService} =
  require("../lib/services/match-analysis-provider-service");
const {validEstimatePayload, makeEstimate} = require("./support");

test("builds a prompt and parses valid estimate output", () => {
  const prompt = buildMatchAnalysisPrompt(
    "Home", "Away", "League", "2026-01-02"
  );
  assert.match(prompt.userPrompt, /Home \(casa\) vs Away/);
  assert.match(prompt.userPrompt, /2026-01-02/);
  assert.match(prompt.userPrompt, /JSON válido/);
  const parsed = parseMatchAnalysis(JSON.stringify(validEstimatePayload()));
  assert.deepEqual(parsed, {...makeEstimate(), likelyResults: [
    {score: "1-0", probability: 0.2},
    {score: "1-1", probability: 0.15},
    {score: "2-1", probability: 0.1},
  ]});
});

test("rejects malformed estimates, probabilities, and scores", () => {
  assert.throws(() => parseMatchAnalysis("{"), /invalid JSON/);
  assert.throws(() => parseMatchAnalysis("null"), /invalid analysis/);
  const payload = validEstimatePayload();
  const badXg = {...payload, xg_casa: 6};
  assert.throws(() => parseMatchAnalysis(JSON.stringify(badXg)),
    /invalid analysis/);
  assert.throws(() => parseMatchAnalysis(JSON.stringify({
    ...payload, contexto_resumo: " ",
  })), /invalid analysis/);
  const badOdds = {...payload, resultado: {
    ...payload.resultado, prob_fora: 0.4,
  }};
  assert.throws(() => parseMatchAnalysis(JSON.stringify(badOdds)),
    /outcome probabilities/);
  const badScore = {...payload, resultado: {
    ...payload.resultado,
    resultados_provaveis: [null, ...payload.resultado.resultados_provaveis.slice(1)],
  }};
  assert.throws(() => parseMatchAnalysis(JSON.stringify(badScore)),
    /probable result/);
  const invalidScore = {...payload, resultado: {
    ...payload.resultado,
    resultados_provaveis: [{placar: "bad", prob: 2},
      ...payload.resultado.resultados_provaveis.slice(1)],
  }};
  assert.throws(() => parseMatchAnalysis(JSON.stringify(invalidScore)),
    /probable result/);
});

test("calculates probabilities and adapts repository estimates", async () => {
  const probabilities = calculateOutcomeProbabilities(1.5, 1);
  assert.ok(Math.abs(probabilities.reduce((sum, p) => sum + p, 0) - 1) < 1e-12);
  assert.throws(() => calculateOutcomeProbabilities(NaN, 1),
    /Unable to calculate/);
  const repository = {async estimateMatch(...args) {
    assert.deepEqual(args, ["Home", "Away", "League", "2026-01-02"]);
    return makeEstimate();
  }};
  const result = await analyzeMatch("Home", "Away", "League", "2026-01-02",
    repository);
  assert.equal(result.xgHome, 1.5);
  assert.equal(result.probabilities.length, 3);
  assert.deepEqual(await new MatchAnalysisProviderService(repository)
    .analyzeMatch("Home", "Away", "League", "2026-01-02"), result);
  const adapter = new GeminiMatchAnalysisRepository({async generate() {
    return JSON.stringify(validEstimatePayload());
  }});
  assert.equal((await adapter.estimateMatch("Home", "Away", "League",
    "2026-01-02")).xgHome, 1.5);
});
