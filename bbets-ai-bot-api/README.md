# Telegram webhook

For MVC responsibilities, component relationships, and class and request
sequence diagrams, see the [backend architecture guide](../docs/architecture.md).

The `bbetsAiBotApi` function is exposed over Firebase's public HTTPS endpoint.
Firebase provides the HTTPS certificate and TLS termination on the supported
webhook port (443).

Before deploying:

1. Choose a webhook secret token of 32–256 characters using only letters,
   digits, underscores, or hyphens. Keep it private. Also have the Telegram
   bot API token and Gemini API key ready. Rotate any existing webhook secret
   shorter than 32 characters and update Telegram's `setWebhook` configuration.
2. Set the Firebase secrets; the CLI prompts for their values:

   ```sh
   firebase functions:secrets:set TELEGRAM_WEBHOOK_SECRET
   firebase functions:secrets:set TELEGRAM_BOT_TOKEN
   firebase functions:secrets:set GEMINI_API_KEY
   ```

3. Deploy the function:

   ```sh
   firebase deploy --only bbets-ai-bot-api
   ```

4. Configure Telegram's `setWebhook` with the deployed function URL and the
   same token as `secret_token`. Set `allowed_updates` to `["message"]` if only
   chat messages should be delivered.

The function rejects requests without the matching
`X-Telegram-Bot-Api-Secret-Token` header. Valid updates are acknowledged with
HTTP 200 after it sends a confirmation message to the Telegram chat; invalid
payloads receive HTTP 400, and bodies larger than 64 KiB receive HTTP 413.
Incoming message text is limited to 4096 characters. All secrets are injected
from Firebase Secret Manager and are not read from a `.env` file.

The `/analisar` command first sends an acknowledgement, then fetches Zulubet's
page for the current UTC date by default. It applies the existing probability,
odds, and EV filters before asking Gemini to analyze each selected match.
Gemini estimates the teams' xG using recent form and Google Search; a Poisson
model with a 0.35 home advantage and Dixon–Coles rho of -0.1 converts those
xG values into 1/X/2 probabilities; the result card shows the Gemini
probability for the selected tip alongside Zulubet's corresponding probability.
Each successfully analyzed match is returned to the chat that requested it
and is not published to the tips channel. Failed analyses are reported to the
requesting chat and are not published as tips.
An optional date can be provided in
`AAAA-MM-DD`, `DD/MM/AAAA`, or `DD-MM-AAAA` format, for example
`/analisar 2026-11-29`. It returns every single-outcome tip meeting the
filters. It uses the tip's probability and average 1/X/2 odds to calculate the
market overround
(`sum(1 / odds) - 1`) and the no-vig fair probability for the tip. EV is
calculated as
`(model probability / (fair probability * (1 + overround))) - 1`, equivalent
to `model probability * offered odds - 1`; this includes the margin already
embedded in the offered odds without subtracting it twice. Fractional Kelly is
`0.25 * EV / (odds - 1)`. Results must have EV above 5%, odds above 1.8, and
probability above 52%; when none qualify, the five closest calculable tips are
returned. Each game is sent as a separate concise Telegram message containing
the candidate status, tip, offered odds, Zulubet and Gemini probabilities,
fair probability, EV, quarter-Kelly, Gemini xG/context, and pass/fail markers
for the three thresholds. Combined tips
(such as 1X) are excluded because Zulubet does not provide a matching average
odd for those markets. Matches with an available full-time score include it in
the analysis, marked green when the tip matches the result and red otherwise.

The `/tip` command accepts content after the command or the text/caption of a
replied-to message (content after the command takes precedence). It publishes
the tip to Telegram channel `-1004477913728`, prefixed with `⚽️ BBets AI Tips`.
For analysis cards, it keeps only the competition, kickoff time, match, tip, and
odds; other submitted messages retain their content, except for a standalone
EV/Kelly percentage line, which is removed.
Once Telegram confirms publication, the submitted tip text and Telegram
message metadata are saved to the Firestore `tips` collection with a server
timestamp.

The function accepts at most one authenticated request per second per warm
instance, returns HTTP 429 with `Retry-After: 1` for faster requests, and is
capped at one instance with one concurrent request. The in-memory rate limit
resets when the instance restarts, so it is not a strict global limit across
cold starts. These are capacity guardrails, not volumetric DDoS protection:
requests still reach the public Firebase endpoint. Cloud Armor in front of a
load balancer, with direct function ingress restricted to that load balancer,
is required to filter attacks before they reach the function.

## Local emulator

The emulator can read the secret from Secret Manager using application-default
credentials. To use a local value instead, create
`bbets-ai-bot-api/.secret.local` with:

```text
TELEGRAM_WEBHOOK_SECRET=<local-secret-token>
TELEGRAM_BOT_TOKEN=<telegram-bot-api-token>
GEMINI_API_KEY=<gemini-api-key>
```

The emulator uses these values locally. Send the webhook secret in the
`X-Telegram-Bot-Api-Secret-Token` header. The file is ignored by Git.

## Quality checks

Run the unit tests and enforced coverage thresholds before changing behavior:

```sh
npm test
npm run test:coverage
npm run lint
npm run build
```
