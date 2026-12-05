const {test} = require("node:test");
const assert = require("node:assert/strict");
const {DefaultCommandService} =
  require("../lib/services/command-service-implementation");
const {persistTip} = require("../lib/services/tip-publishing-service");

test("publishes tip metadata through the injected repository", async () => {
  let published;
  const command = {
    chatId: 7, channelId: 9, updateId: 11, messageId: 13, content: "tip",
  };
  await persistTip(command, {async publish(tip) {
    published = tip;
  }});
  assert.deepEqual(published, {
    content: "tip",
    telegramUpdateId: 11,
    sourceChatId: 7,
    sourceMessageId: 13,
    channelId: 9,
  });
});

test("reports persistence failures without swallowing them", async () => {
  const original = console.error;
  console.error = () => {};
  try {
    await assert.rejects(persistTip({
      chatId: 1, channelId: 2, updateId: 3, messageId: 4, content: "tip",
    }, {async publish() {
      throw new Error("storage");
    }}),
    /Failed to save published tip/);
  } finally {
    console.error = original;
  }
});

test("routes validated commands to tip and match services", async () => {
  const published = [];
  const date = new Date("2026-03-04T00:00:00Z");
  const report = {qualified: false, matches: []};
  const service = new DefaultCommandService(
    {async publish(tip) {
      published.push(tip);
    }},
    {async analyzeMatchesForDate(input) {
      assert.equal(input, date);
      return report;
    }}
  );
  await service.publishTip({
    chatId: 1, channelId: 2, updateId: 3, messageId: 4, content: "x",
  });
  assert.equal(published.length, 1);
  assert.equal(await service.analyzeMatches({chatId: 1, date}), report);
});
