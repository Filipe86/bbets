const {test} = require("node:test");
const assert = require("node:assert/strict");
const {bbetsAuthApi} = require("../lib");

test("returns the health response over the HTTPS handler", async () => {
  const response = {
    code: 0,
    body: undefined,
    status(code) {
      this.code = code; return this;
    },
    json(body) {
      this.body = body; return this;
    },
  };
  await bbetsAuthApi({}, response);
  assert.equal(response.code, 200);
  assert.deepEqual(response.body, {status: "ok"});
});
