/**
 * @param {string} value HTML cell contents.
 * @return {string} Readable text with common HTML entities decoded.
 */
export function getCellText(value: string): string {
  return value
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(
      /&(#x[\da-f]+|#\d+|amp|nbsp|quot|apos|lt|gt);/gi,
      (entity, code) => {
        if (code[0] === "#") {
          const codePoint = code.charAt(1).toLowerCase() === "x" ?
            Number.parseInt(code.slice(2), 16) :
            Number.parseInt(code.slice(1), 10);
          return Number.isFinite(codePoint) && codePoint >= 0 &&
            codePoint <= 0x10ffff ?
            String.fromCodePoint(codePoint) : "";
        }

        const entities: {[key: string]: string} = {
          amp: "&",
          nbsp: " ",
          quot: "\"",
          apos: "'",
          lt: "<",
          gt: ">",
        };
        return entities[code.toLowerCase()] ?? entity;
      }
    )
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * @param {string} rowHtml HTML for one outer match row.
 * @return {string[]} Cell contents from the outer row only.
 */
export function getOuterCells(rowHtml: string): string[] {
  const cells: string[] = [];
  const tags = /<\/?(td|tr)\b[^>]*>/gi;
  let rowDepth = 0;
  let cellDepth = 0;
  let cellStart = -1;
  let match: RegExpExecArray | null;
  while ((match = tags.exec(rowHtml)) !== null) {
    const isClosing = match[0].startsWith("</");
    const tagName = match[1]?.toLowerCase();
    if (tagName === "tr") {
      rowDepth += isClosing ? -1 : 1;
      continue;
    }
    if (tagName !== "td") {
      continue;
    }
    if (!isClosing && rowDepth === 1 && cellDepth === 0) {
      cellStart = tags.lastIndex;
    }
    cellDepth += isClosing ? -1 : 1;
    if (isClosing && cellDepth === 0 && cellStart >= 0) {
      cells.push(rowHtml.slice(cellStart, match.index));
      cellStart = -1;
    }
  }
  return cells;
}
