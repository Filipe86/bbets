# Telegram webhook

The `bbetsAiBotApi` function is exposed over Firebase's public HTTPS endpoint.
Firebase provides the HTTPS certificate and TLS termination on the supported
webhook port (443).

Before deploying:

1. Choose a webhook secret token of 32–256 characters using only letters,
   digits, underscores, or hyphens. Keep it private. Also have the Telegram
   bot's API token ready. Rotate any existing webhook secret shorter than 32
   characters and update Telegram's `setWebhook` configuration.
2. Set both Firebase secrets; the CLI prompts for their values:

   ```sh
   firebase functions:secrets:set TELEGRAM_WEBHOOK_SECRET
   firebase functions:secrets:set TELEGRAM_BOT_TOKEN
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
Incoming message text is limited to 4096 characters. Both secrets are injected
from Firebase Secret Manager and are not read from a `.env` file.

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
```

The emulator uses these values locally. Send the webhook secret in the
`X-Telegram-Bot-Api-Secret-Token` header. The file is ignored by Git.
