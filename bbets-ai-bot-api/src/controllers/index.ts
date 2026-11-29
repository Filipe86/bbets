import {timingSafeEqual} from "node:crypto";
import {defineSecret} from "firebase-functions/params";
import {onRequest} from "firebase-functions/v2/https";
import {handleTelegramUpdate} from "../services/telegram-update-service";
import {isTelegramUpdate} from "../models/telegram-update-validator";

const telegramWebhookSecret = defineSecret("TELEGRAM_WEBHOOK_SECRET");
const telegramBotToken = defineSecret("TELEGRAM_BOT_TOKEN");

/**
 * @param {string} secret Configured webhook secret.
 * @return {boolean} Whether the secret meets Telegram's allowed format.
 */
function isValidTelegramSecret(secret: string): boolean {
  return /^[A-Za-z0-9_-]{1,256}$/.test(secret);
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

export const bbetsAiBotApi = onRequest(
  {invoker: "public", secrets: [telegramWebhookSecret, telegramBotToken]},
  async (request, response) => {
    if (request.method !== "POST") {
      response.set("Allow", "POST").status(405).json({
        status: "error",
        message: "Method not allowed",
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

    if (!isTelegramUpdate(request.body)) {
      response.status(400).json({
        status: "error",
        message: "Invalid Telegram update",
      });
      return;
    }

    await handleTelegramUpdate(request.body, telegramBotToken.value());

    response.status(200).json({
      status: "ok",
    });
  }
);
