/**
 * @param {string} text Full analysis response.
 * @param {number} maxLength Maximum output message length.
 * @return {string[]} One output message per game.
 */
export function splitAnalysisByGame(text: string, maxLength: number): string[] {
  const [heading, ...games] = text.split("\n\n");
  if (games.length === 0) {
    return [text];
  }
  const messages = games.map((game, index) =>
    index === 0 ? `${heading}\n\n${game}` : game
  );
  if (messages.some((message) =>
    message.length > maxLength
  )) {
    throw new Error("Analysis segment exceeds the message limit");
  }
  return messages;
}
