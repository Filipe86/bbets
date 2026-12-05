const {test} = require("node:test");
const assert = require("node:assert/strict");
const {isValidBotToken, isValidWebhookSecret, hasValidSecretToken} =
  require("../lib/controllers/webhook-auth");

const secret = "valid_webhook_secret_token_1234567890";
process.env.TELEGRAM_WEBHOOK_SECRET = secret;
process.env.TELEGRAM_BOT_TOKEN = "123:abc";
process.env.GEMINI_API_KEY = "analysis-key";
const api = require("../lib").bbetsAiBotApi;

function response() {
  return {
    code: 200, headers: {}, body: undefined,
    set(key, value) {
      this.headers[key] = value; return this;
    },
    status(code) {
      this.code = code; return this;
    },
    json(body) {
      this.body = body; return this;
    },
  };
}

async function request(method = "POST", body = {update_id: 1}, header = secret,
  size = 0) {
  const result = response();
  await api({method, body, rawBody: Buffer.alloc(size),
    get: () => header}, result);
  return result;
}

test("validates credentials and handles every webhook response path", async () => {
  assert.equal(isValidWebhookSecret(secret), true);
  assert.equal(isValidWebhookSecret("short"), false);
  assert.equal(isValidBotToken("123:abc"), true);
  assert.equal(isValidBotToken("bad"), false);
  assert.equal(hasValidSecretToken(secret, secret), true);
  assert.equal(hasValidSecretToken(undefined, secret), false);
  const originalNow = Date.now;
  let now = 100_000;
  Date.now = () => now;
  try {
    assert.equal((await request("GET")).code, 405);
    assert.equal((await request("POST", {}, secret, 65_537)).code, 413);
    process.env.TELEGRAM_WEBHOOK_SECRET = "short";
    assert.equal((await request()).code, 500);
    process.env.TELEGRAM_WEBHOOK_SECRET = secret;
    assert.equal((await request("POST", {}, "wrong")).code, 401);
    process.env.TELEGRAM_BOT_TOKEN = "bad";
    assert.equal((await request()).code, 500);
    now += 1_001;
    process.env.TELEGRAM_BOT_TOKEN = "123:abc";
    assert.equal((await request("POST", null)).code, 400);
    now += 1_001;
    assert.equal((await request()).code, 200);
    assert.equal((await request()).code, 429);
  } finally {
    Date.now = originalNow;
  }
});
