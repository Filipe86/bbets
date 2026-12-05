const {test} = require("node:test");
const assert = require("node:assert/strict");
const commands = require("../lib/controllers/command-parser");
const {getTipContent} = require("../lib/controllers/tip-content-parser");
const {splitAnalysisByGame} =
  require("../lib/controllers/analysis-message-splitter");
const {
  isValidInboundUpdate,
  mapInboundMessage,
} = require("../lib/controllers/inbound-update-validator");
const {isTelegramApiResponse} =
  require("../lib/repositories/telegram-api-response-validator");
const {getCellText, getOuterCells} =
  require("../lib/services/html-text-parser");
const cells = require("../lib/services/match-cell-parser");

test("normalizes commands and validates supported UTC dates", () => {
  assert.equal(commands.getCommand(" /TIP@bot extra "), "/tip");
  assert.equal(commands.getCommand(undefined), undefined);
  assert.equal(commands.parseAnalysisDate("2024-02-29").toISOString(),
    "2024-02-29T00:00:00.000Z");
  assert.equal(commands.parseAnalysisDate("29/02/2024").getUTCDate(), 29);
  assert.equal(commands.parseAnalysisDate("29-02-2024").getUTCMonth(), 1);
  assert.equal(commands.parseAnalysisDate("2023-02-29"), undefined);
  assert.equal(commands.parseAnalysisDate("0999-01-01"), undefined);
  assert.match(commands.getCommandResponse("/relatorio"), /Relatório/);
  assert.match(commands.getCommandResponse("/unknown"), /não reconhecido/);
});

test("cleans tip content and keeps only structured cards", () => {
  const card = "🏆 Liga\n⏰ 20:00\nHome - Away\n💡 Palpite: 1\n" +
    "💹 Odds: 2.20\nEV: 10% | Kelly 1/4: 5%\n";
  assert.equal(getTipContent("/tip inline", card), "inline");
  assert.equal(getTipContent("/tip", card),
    "🏆 Liga\n⏰ 20:00\nHome - Away\n💡 Palpite: 1\n💹 Odds: 2.20");
  assert.equal(getTipContent(undefined, "  plain\n\n\ntext  "), "plain\n\ntext");
});

test("splits analysis safely and validates/maps inbound updates", () => {
  assert.deepEqual(splitAnalysisByGame("heading\n\none\n\ntwo", 20),
    ["heading\n\none", "two"]);
  assert.deepEqual(splitAnalysisByGame("only one", 1), ["only one"]);
  assert.throws(() => splitAnalysisByGame("heading\n\nlong game", 5),
    /message limit/);
  const update = {update_id: 7, message: {message_id: 2, chat: {id: 5},
    text: "/tip", reply_to_message: {caption: "tip"}}};
  assert.equal(isValidInboundUpdate(update), true);
  assert.deepEqual(mapInboundMessage(update), {
    updateId: 7, messageId: 2, chatId: 5, text: "/tip", replyCaption: "tip",
  });
  assert.equal(mapInboundMessage({update_id: 8}), undefined);
  assert.equal(isValidInboundUpdate({update_id: -1}), false);
  assert.equal(isValidInboundUpdate({update_id: "7"}), false);
  assert.equal(isValidInboundUpdate({update_id: 7, message: null}), false);
  assert.equal(isValidInboundUpdate({update_id: 7, message: {
    message_id: 0, chat: {id: 5},
  }}), false);
  assert.equal(isValidInboundUpdate({update_id: 7, message: {
    message_id: 1, chat: {id: 0}, text: "x",
  }}), false);
  assert.equal(isValidInboundUpdate({update_id: 7, message: {
    message_id: 1, chat: {id: 5}, text: "x".repeat(4097),
  }}), false);
  assert.equal(isValidInboundUpdate({update_id: 7, message: {
    message_id: 1, chat: {id: 5}, reply_to_message: [],
  }}), false);
  assert.equal(isValidInboundUpdate({update_id: 7, message: {
    message_id: 1, chat: {id: 5}, reply_to_message: {text: "reply"},
  }}), true);
  assert.equal(isValidInboundUpdate({update_id: 7, message: {
    message_id: 1, chat: {id: 5}, reply_to_message: {caption: "x".repeat(4097)},
  }}), false);
  assert.equal(isTelegramApiResponse({ok: true}), true);
  assert.equal(isTelegramApiResponse([]), false);
});

test("extracts HTML text, outer cells, and match cell values", () => {
  assert.equal(getCellText("<script>bad</script>A<br>&amp;&#x41;&#99999999;"),
    "A &A");
  assert.deepEqual(getOuterCells("<tr><td>A</td><td><table><tr><td>B</td>" +
    "</tr></table>C</td></tr>"), ["A", "<table><tr><td>B</td></tr></table>C"]);
  assert.deepEqual(getOuterCells("<tr><td>unfinished"), []);
  assert.equal(cells.getLeague("<img title=\"Premier &amp; League\">"),
    "Premier & League");
  assert.equal(cells.getLeague("none"), "Campeonato indisponível");
  assert.equal(cells.getKickoffTime("<noscript>21:00</noscript>"), "21:00");
  assert.equal(cells.getKickoffTime(""), "Hora indisponível");
  assert.equal(cells.getFullTimeResult("2 : 1"), "2:1");
  assert.equal(cells.getFullTimeResult("unknown"), undefined);
  assert.equal(cells.getOutcomeFromScore("2:1"), "1");
  assert.equal(cells.getOutcomeFromScore("1:1"), "X");
  assert.equal(cells.getOutcomeFromScore("0:2"), "2");
  assert.throws(() => cells.getOutcomeFromScore(""), /Invalid validated/);
});
