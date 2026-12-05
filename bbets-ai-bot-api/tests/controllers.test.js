const {test} = require("node:test");
const assert = require("node:assert/strict");
const {CommandController} = require("../lib/controllers/command-controller");
const {handleTipController} =
  require("../lib/controllers/tip-command-controller");
const {handleAnalysisController} =
  require("../lib/controllers/analysis-command-controller");
const {publishTipOutput} =
  require("../lib/controllers/tip-command-output");
const {sendAnalysisOutput} =
  require("../lib/controllers/analysis-command-output");
const {formatAnalysisReport} =
  require("../lib/controllers/analysis-report-formatter");
const {formatMatchReport} =
  require("../lib/controllers/match-report-formatter");
const {makeAnalysis, makeCandidate, makeNotifier} = require("./support");

test("dispatches mapped commands and ignores updates without a message", async () => {
  const notifier = makeNotifier();
  const service = {async publishTip() {}, async analyzeMatches() {
    return {qualified: false, matches: []};
  }};
  const controller = new CommandController(service, notifier);
  await controller.handle(undefined);
  await controller.handle({updateId: 1, messageId: 2, chatId: 3, text: "/other"});
  await controller.handle({
    updateId: 3, messageId: 4, chatId: 5, text: "/tip", replyText: "tip",
  });
  await controller.handle({updateId: 2, messageId: 3, chatId: 4, text: "/analisar"});
  assert.match(notifier.messages[0].text, /não reconhecido/);
  assert.match(notifier.messages[4].text, /Nenhum jogo/);
});

test("validates analysis dates and formats analysis output on failure", async () => {
  const notifier = makeNotifier();
  const service = {async analyzeMatches() {
    throw new Error("offline");
  }};
  await handleAnalysisController(2, "/analisar bad", service, notifier);
  await handleAnalysisController(2, "/analisar one two", service, notifier);
  await handleAnalysisController(2, "/analisar 2026-03-04", service, notifier);
  await handleAnalysisController(2, undefined, service, notifier);
  assert.equal(notifier.messages.length, 6);
  assert.match(notifier.messages[0].text, /Data inválida/);
  assert.match(notifier.messages[2].text, /2026-03-04/);
  assert.match(notifier.messages[3].text, /Não foi possível/);
});

test("publishes and confirms tips only when they fit the output limit", async () => {
  const notifier = makeNotifier();
  let publishCount = 0;
  const service = {async publishTip() {
    publishCount += 1;
  }};
  const command = {chatId: 1, channelId: 2, updateId: 3, messageId: 4,
    content: "tip"};
  await publishTipOutput(command, service, notifier);
  assert.equal(publishCount, 1);
  assert.deepEqual(notifier.messages.map(({chatId}) => chatId), [2, 1]);
  notifier.maxMessageLength = 1;
  await publishTipOutput(command, service, notifier);
  assert.equal(publishCount, 1);
  assert.match(notifier.messages[2].text, /limite/);
});

test("handles tip content, report criteria, and successful analysis output", async () => {
  const notifier = makeNotifier();
  const service = {async publishTip() {}, async analyzeMatches() {
    return {qualified: true, matches: [{match: makeCandidate(),
      analysis: makeAnalysis({summary: "Context"})}]};
  }};
  await handleTipController({
    updateId: 1, messageId: 2, chatId: 3, text: "/tip", replyText: "reply",
  }, service, notifier);
  await handleTipController({
    updateId: 1, messageId: 2, chatId: 3, text: "/tip",
  }, service, notifier);
  await sendAnalysisOutput({chatId: 3}, service, notifier);
  assert.match(notifier.messages[1].text, /Dica publicada/);
  assert.match(notifier.messages[2].text, /Envie o conteúdo/);
  assert.match(notifier.messages[4].text, /Candidato/);
  const report = formatAnalysisReport({qualified: false, matches: [{
    match: makeCandidate({expectedValue: 0}), analysis: makeAnalysis(),
  }]});
  assert.match(report, /5 mais próximos/);
  assert.match(formatMatchReport(makeCandidate({fullTimeResult: "2:1"}),
    makeAnalysis()), /Resultado FT/);
  assert.match(formatMatchReport(makeCandidate({
    tip: "X", fullTimeResult: "1:1",
  }), makeAnalysis()), /🟢 Resultado FT/);
  assert.match(formatMatchReport(makeCandidate({
    tip: "2", fullTimeResult: "0:1", averageOdds: 1, probability: 0.1,
  }), makeAnalysis()), /⚠️ Não cumpre/);
  assert.throws(() => formatMatchReport(makeCandidate({tip: "1X"}),
    makeAnalysis()), /selected tip probability/);
});
