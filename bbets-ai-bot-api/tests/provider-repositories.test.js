const {test} = require("node:test");
const assert = require("node:assert/strict");
const {GeminiAnalysisApiRepository} =
  require("../lib/repositories/gemini-analysis-api-repository");
const {ZulubetMatchPageRepository} =
  require("../lib/repositories/zulubet-match-page-repository");
const quiet = async (action) => {
  const original = console.error;
  console.error = () => {};
  try {
    return await action();
  } finally {
    console.error = original;
  }
};

test("requests and parses analysis text, rejecting API failures", async () => {
  let request;
  const success = new GeminiAnalysisApiRepository("key", async (url, options) => {
    request = {url, options};
    return Response.json({candidates: [{content: {parts: [{text: "answer"}]}}]});
  });
  assert.equal(await success.generate("system", "user"), "answer");
  assert.match(request.url, /generateContent/);
  assert.match(request.options.headers["x-goog-api-key"], /key/);
  await assert.rejects(new GeminiAnalysisApiRepository(" ", fetch)
    .generate("s", "u"), /not configured/);
  const failed = new GeminiAnalysisApiRepository("key", async () =>
    new Response("failed", {status: 503}));
  await quiet(() => assert.rejects(failed.generate("s", "u"), /returned an error/));
  const badJson = new GeminiAnalysisApiRepository("key", async () => ({
    ok: true, status: 200, async json() {
      throw new Error("bad json");
    },
  }));
  await quiet(() => assert.rejects(badJson.generate("s", "u"), /invalid JSON/));
  const empty = new GeminiAnalysisApiRepository("key", async () =>
    Response.json({candidates: []}));
  await assert.rejects(empty.generate("s", "u"), /did not contain text/);
  const nonObject = new GeminiAnalysisApiRepository("key", async () =>
    Response.json(null));
  await assert.rejects(nonObject.generate("s", "u"), /invalid response/);
  await quiet(() => assert.rejects(
    new GeminiAnalysisApiRepository("key", async () => {
      throw Error("offline");
    })
      .generate("s", "u"), /request failed/
  ));
});

test("fetches a dated match page and rejects network, status, and size errors",
  async () => {
    let url;
    const repository = new ZulubetMatchPageRepository(async (target) => {
      url = target;
      return new Response("html");
    });
    assert.equal(await repository.fetchMatchPage(new Date("2026-03-04")), "html");
    assert.match(url, /04-03-2026/);
    await quiet(() => assert.rejects(
      new ZulubetMatchPageRepository(async () => {
        throw Error("offline");
      })
        .fetchMatchPage(new Date()), /request failed/
    ));
    await quiet(() => assert.rejects(
      new ZulubetMatchPageRepository(async () =>
        new Response("", {status: 500})).fetchMatchPage(new Date()),
      /returned an error/
    ));
    await assert.rejects(new ZulubetMatchPageRepository(async () =>
      new Response("x".repeat(2 * 1024 * 1024 + 1)))
      .fetchMatchPage(new Date()), /maximum allowed size/);
  });
