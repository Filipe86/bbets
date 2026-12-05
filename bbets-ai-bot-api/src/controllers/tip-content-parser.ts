const TIP_EV_KELLY_LINE = new RegExp(
  "^[\\t ]*(?:📈\\s*)?EV:\\s*[-+]?\\d+(?:[.,]\\d+)?%\\s*\\|\\s*" +
    "Kelly(?:\\s+1/4)?:\\s*[-+]?\\d+(?:[.,]\\d+)?%[\\t ]*(?:\\r?\\n|$)",
  "gim"
);

/**
 * @param {string | undefined} text Tip command text.
 * @param {string | undefined} replyContent Replied text or caption.
 * @return {string} Cleaned tip content.
 */
export function getTipContent(
  text: string | undefined,
  replyContent: string | undefined
): string {
  const commandContent =
    text?.trim().replace(/^\/tip(?:@\S+)?/i, "").trim() ?? "";
  const content = commandContent || replyContent?.trim() || "";
  const cleaned = content.replace(TIP_EV_KELLY_LINE, "")
    .replace(/\n{3,}/g, "\n\n").trim();
  const lines = cleaned.split(/\r?\n/);
  const competition = lines.find((line) => /^\s*🏆\s*\S/.test(line));
  const kickoff = lines.find((line) => /^\s*⏰\s*\S/.test(line));
  const tip = lines.find((line) => /^\s*💡\s*Palpite:\s*\S/.test(line));
  const odds = lines.find((line) => /^\s*💹\s*Odds:\s*\S/.test(line));
  if (!competition || !kickoff || !tip || !odds) {
    return cleaned;
  }
  const match = lines.slice(lines.indexOf(kickoff) + 1, lines.indexOf(tip))
    .find((line) => line.trim());
  return match ? [
    competition.trim(), kickoff.trim(), match.trim(), tip.trim(), odds.trim(),
  ].join("\n") : cleaned;
}
