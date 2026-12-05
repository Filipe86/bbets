import {timingSafeEqual} from "node:crypto";

const MIN_REQUEST_INTERVAL_MS = 1000;
let lastAcceptedRequestAt = 0;

/**
 * @param {string} secret Configured webhook secret.
 * @return {boolean} Whether the secret has a safe format.
 */
export function isValidWebhookSecret(secret: string): boolean {
  return /^[A-Za-z0-9_-]{32,256}$/.test(secret);
}

/**
 * @param {string} token Configured bot token.
 * @return {boolean} Whether the token is safe for the Bot API URL.
 */
export function isValidBotToken(token: string): boolean {
  return /^\d+:[A-Za-z0-9_-]{1,256}$/.test(token);
}

/**
 * @param {string | undefined} received Secret from the webhook request.
 * @param {string} configured Secret configured in Firebase.
 * @return {boolean} Whether the secret values match.
 */
export function hasValidSecretToken(
  received: string | undefined,
  configured: string
): boolean {
  if (!received) {
    return false;
  }
  const receivedBytes = Buffer.from(received, "utf8");
  const configuredBytes = Buffer.from(configured, "utf8");
  return receivedBytes.length === configuredBytes.length &&
    timingSafeEqual(receivedBytes, configuredBytes);
}

/**
 * @return {boolean} Whether a request is rate-limited on this instance.
 */
export function isRequestRateLimited(): boolean {
  const now = Date.now();
  if (now - lastAcceptedRequestAt < MIN_REQUEST_INTERVAL_MS) {
    return true;
  }
  lastAcceptedRequestAt = now;
  return false;
}
