const {test} = require("node:test");
const assert = require("node:assert/strict");
const {FirestoreTipRepository} =
  require("../lib/repositories/firestore-tip-repository");
const {TelegramApiNotifier} =
  require("../lib/repositories/telegram-api-notifier");
const quiet = async (action) => {
  const original = console.error;
  console.error = () => {};
  try {
    return await action();
  } finally {
    console.error = original;
  }
};

test("persists tips with a server timestamp", async () => {
  let saved;
  const repository = new FirestoreTipRepository(() => ({
    collection(name) {
      assert.equal(name, "tips");
      return {async add(value) {
        saved = value;
      }};
    },
  }));
  await repository.publish({content: "tip", sourceChatId: 1});
  assert.equal(saved.content, "tip");
  assert.equal(typeof saved.publishedAt, "object");
});

test("sends messages and handles API errors", async () => {
  let sent;
  const notifier = new TelegramApiNotifier("token", async (url, options) => {
    sent = {url, body: JSON.parse(options.body)};
    return Response.json({ok: true});
  });
  await notifier.send(4, "hello");
  assert.equal(sent.body.chat_id, 4);
  assert.match(sent.url, /sendMessage/);
  const badResponse = new TelegramApiNotifier("token", async () =>
    Response.json({ok: false}));
  await quiet(() => assert.rejects(badResponse.send(1, "x"), /failed/));
  const invalidJson = new TelegramApiNotifier("token", async () => ({
    ok: true, status: 200, async json() {
      throw Error("bad");
    },
  }));
  await quiet(() => assert.rejects(invalidJson.send(1, "x"), /invalid response/));
  await quiet(() => assert.rejects(
    new TelegramApiNotifier("token", async () => {
      throw Error("offline");
    })
      .send(1, "x"), /request failed/
  ));
});
