import type {MatchPageRepository} from "./match-page-repository";

const ZULUBET_URL = "https://www.zulubet.com";
const MAX_PAGE_BYTES = 2 * 1024 * 1024;

/**
 * Fetches Zulubet HTML pages.
 */
export class ZulubetMatchPageRepository implements MatchPageRepository {
  /**
   * @param {Function} fetchImpl Fetch implementation.
   */
  constructor(private readonly fetchImpl: typeof fetch = fetch) {}

  /**
   * @param {Date} date Match date.
   * @return {Promise<string>} Page HTML.
   */
  async fetchMatchPage(date: Date): Promise<string> {
    const [year, month, day] =
      date.toISOString().slice(0, 10).split("-");
    const datePath = `${day}-${month}-${year}`;
    let response: Response;
    try {
      response = await this.fetchImpl(
        `${ZULUBET_URL}/tips-${datePath}.html`,
        {
          headers: {"Accept": "text/html"},
          signal: AbortSignal.timeout(20_000),
        }
      );
    } catch (error) {
      console.error("Zulubet page request failed", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
      throw new Error("Zulubet page request failed");
    }

    if (!response.ok) {
      console.error("Zulubet page returned an error", {
        status: response.status,
      });
      throw new Error("Zulubet page request returned an error");
    }

    const html = await response.text();
    if (new TextEncoder().encode(html).byteLength > MAX_PAGE_BYTES) {
      throw new Error("Zulubet page exceeded the maximum allowed size");
    }
    return html;
  }
}
