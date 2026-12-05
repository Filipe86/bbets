export const INVALID_ANALYSIS_DATE_MESSAGE =
  "Data inválida. Formatos: AAAA-MM-DD, DD/MM/AAAA ou DD-MM-AAAA.";

/**
 * @param {string | undefined} text Inbound message text.
 * @return {string | undefined} Normalized command.
 */
export function getCommand(text: string | undefined): string | undefined {
  return text?.trim().split(/\s+/, 1)[0]?.toLowerCase().replace(/@.+$/, "");
}

/**
 * @param {string} value Date supplied to /analisar.
 * @return {Date | undefined} Parsed UTC date, or undefined for invalid input.
 */
export function parseAnalysisDate(value: string): Date | undefined {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const dayFirst = /^(\d{2})([-/])(\d{2})\2(\d{4})$/.exec(value);
  const year = Number(iso?.[1] ?? dayFirst?.[4]);
  const month = Number(iso?.[2] ?? dayFirst?.[3]);
  const day = Number(iso?.[3] ?? dayFirst?.[1]);
  if ((!iso && !dayFirst) || year < 1000) {
    return undefined;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day ? date : undefined;
}

/**
 * @param {string | undefined} text Inbound command message.
 * @return {string} Response corresponding to the received command.
 */
export function getCommandResponse(text: string | undefined): string {
  return getCommand(text) === "/relatorio" ?
    "Relatório solicitado. Aguarde enquanto preparo o relatório." :
    "Comando não reconhecido. Use /analisar, /tip ou /relatorio.";
}
