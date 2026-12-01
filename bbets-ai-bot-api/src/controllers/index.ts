import {timingSafeEqual} from "node:crypto";
import {defineSecret} from "firebase-functions/params";
import {onRequest} from "firebase-functions/v2/https";
import {handleTelegramUpdate} from "../services/telegram-update-service";
import {isTelegramUpdate} from "../models/telegram-update-validator";

const telegramWebhookSecret = defineSecret("TELEGRAM_WEBHOOK_SECRET");
const telegramBotToken = defineSecret("TELEGRAM_BOT_TOKEN");
const geminiApiKey = defineSecret("GEMINI_API_KEY");
const MAX_REQUEST_BODY_BYTES = 64 * 1024;
const MIN_REQUEST_INTERVAL_MS = 1000;
let lastAcceptedRequestAt = 0;

/**
 * @param {string} secret Configured webhook secret.
 * @return {boolean} Whether the secret has sufficient length and a safe format.
 */
function isValidTelegramSecret(secret: string): boolean {
  return /^[A-Za-z0-9_-]{32,256}$/.test(secret);
}

/**
 * @param {string} token Configured Telegram bot token.
 * @return {boolean} Whether the token is safe to use in the Bot API URL.
 */
function isValidTelegramBotToken(token: string): boolean {
  return /^\d+:[A-Za-z0-9_-]{1,256}$/.test(token);
}

/**
 * @param {string | undefined} receivedSecret Secret from the webhook request.
 * @param {string} configuredSecret Secret configured in Firebase.
 * @return {boolean} Whether both secret values match.
 */
function hasValidSecretToken(
  receivedSecret: string | undefined,
  configuredSecret: string
): boolean {
  if (!receivedSecret) {
    return false;
  }

  const receivedBuffer = Buffer.from(receivedSecret, "utf8");
  const configuredBuffer = Buffer.from(configuredSecret, "utf8");
  return receivedBuffer.length === configuredBuffer.length &&
    timingSafeEqual(receivedBuffer, configuredBuffer);
}

/**
 * @return {boolean} Whether a request can be accepted by this warm instance.
 */
function isRateLimited(): boolean {
  const now = Date.now();
  if (now - lastAcceptedRequestAt < MIN_REQUEST_INTERVAL_MS) {
    return true;
  }
  lastAcceptedRequestAt = now;
  return false;
}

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
        status: "error",
        message: "Method not allowed",
      });
      return;
    }

    if (request.rawBody.length > MAX_REQUEST_BODY_BYTES) {
      response.status(413).json({
        status: "error",
        message: "Request body too large",
      });
      return;
    }

    const configuredSecret = telegramWebhookSecret.value();
    if (!isValidTelegramSecret(configuredSecret)) {
      console.error("Telegram webhook secret is not configured correctly");
      response.status(500).json({
        status: "error",
        message: "Webhook authentication is not configured",
      });
      return;
    }

    if (!hasValidSecretToken(
      request.get("X-Telegram-Bot-Api-Secret-Token"),
      configuredSecret
    )) {
      response.status(401).json({
        status: "error",
        message: "Unauthorized",
      });
      return;
    }

    if (isRateLimited()) {
      response.set("Retry-After", "1").status(429).json({
        status: "error",
        message: "Too many requests",
      });
      return;
    }

    if (!isTelegramUpdate(request.body)) {
      response.status(400).json({
        status: "error",
        message: "Invalid Telegram update",
      });
      return;
    }

    const configuredBotToken = telegramBotToken.value();
    if (!isValidTelegramBotToken(configuredBotToken)) {
      console.error("Telegram bot token is not configured correctly");
      response.status(500).json({
        status: "error",
        message: "Webhook is not configured",
      });
      return;
    }

    await handleTelegramUpdate(
      request.body,
      configuredBotToken,
      geminiApiKey.value()
    );

    response.status(200).json({
      status: "ok",
    });
  }
);
