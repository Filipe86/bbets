import {defineSecret} from "firebase-functions/params";
import {onRequest} from "firebase-functions/v2/https";
import {
  isValidInboundUpdate,
  mapInboundMessage,
} from "./inbound-update-validator";
import {
  createCommandController,
} from "../composition";
import {
  hasValidSecretToken,
  isRequestRateLimited,
  isValidBotToken,
  isValidWebhookSecret,
} from "./webhook-auth";

const telegramWebhookSecret = defineSecret("TELEGRAM_WEBHOOK_SECRET");
const telegramBotToken = defineSecret("TELEGRAM_BOT_TOKEN");
const geminiApiKey = defineSecret("GEMINI_API_KEY");
const MAX_REQUEST_BODY_BYTES = 64 * 1024;

export const bbetsAiBotApi = onRequest(
  {
    invoker: "public",
    secrets: [telegramWebhookSecret, telegramBotToken, geminiApiKey],
    timeoutSeconds: 540,
    maxInstances: 1,
    concurrency: 1,
  },
  async (request, response) => {
    if (request.method !== "POST") {
      response.set("Allow", "POST").status(405).json({
        status: "error", message: "Method not allowed",
      });
      return;
    }
    if (request.rawBody.length > MAX_REQUEST_BODY_BYTES) {
      response.status(413).json({
        status: "error", message: "Request body too large",
      });
      return;
    }

    const secret = telegramWebhookSecret.value();
    if (!isValidWebhookSecret(secret)) {
      console.error("Telegram webhook secret is not configured correctly");
      response.status(500).json({
        status: "error",
        message: "Webhook authentication is not configured",
      });
      return;
    }
    if (!hasValidSecretToken(
      request.get("X-Telegram-Bot-Api-Secret-Token"), secret
    )) {
      response.status(401).json({status: "error", message: "Unauthorized"});
      return;
    }
    if (isRequestRateLimited()) {
      response.set("Retry-After", "1").status(429).json({
        status: "error", message: "Too many requests",
      });
      return;
    }
    if (!isValidInboundUpdate(request.body)) {
      response.status(400).json({
        status: "error", message: "Invalid Telegram update",
      });
      return;
    }

    const token = telegramBotToken.value();
    if (!isValidBotToken(token)) {
      console.error("Telegram bot token is not configured correctly");
      response.status(500).json({
        status: "error", message: "Webhook is not configured",
      });
      return;
    }
    const controller = createCommandController(
      token, geminiApiKey.value()
    );
    await controller.handle(mapInboundMessage(request.body));
    response.status(200).json({status: "ok"});
  }
);
