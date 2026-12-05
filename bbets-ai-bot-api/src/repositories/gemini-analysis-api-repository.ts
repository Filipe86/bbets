import type {GeminiApiResponse} from "../models/gemini-api-response";
import type {TextGenerationRepository} from "./text-generation-repository";

const GEMINI_MODEL = "gemini-3.5-flash-lite";

/**
 * Sends prompts to the Gemini API and returns its response text.
 */
export class GeminiAnalysisApiRepository implements TextGenerationRepository {
  /**
   * @param {string} apiKey Gemini API key.
   * @param {Function} fetchImpl Fetch implementation.
   */
  constructor(
    private readonly apiKey: string,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  /**
   * @param {string} systemPrompt System instruction.
   * @param {string} userPrompt Match-analysis prompt.
   * @return {Promise<string>} Gemini response text.
   */
  async generate(systemPrompt: string, userPrompt: string): Promise<string> {
    if (!this.apiKey.trim()) {
      throw new Error("Gemini API key is not configured");
    }
    let response: Response;
    try {
      response = await this.fetchImpl(
        "https://generativelanguage.googleapis.com/v1beta/models/" +
          `${GEMINI_MODEL}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": this.apiKey,
          },
          body: JSON.stringify({
            systemInstruction: {parts: [{text: systemPrompt}]},
            contents: [{parts: [{text: userPrompt}]}],
            tools: [{google_search: {}}],
            generationConfig: {
              temperature: 0.1, responseMimeType: "application/json",
            },
          }),
          signal: AbortSignal.timeout(30_000),
        }
      );
    } catch (error) {
      console.error("Gemini analysis request failed", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
      throw new Error("Gemini analysis request failed");
    }
    if (!response.ok) {
      console.error("Gemini analysis returned an error", {
        status: response.status,
      });
      throw new Error("Gemini analysis returned an error");
    }
    return this.getResponseText(response);
  }

  /**
   * @param {Response} response Successful Gemini API response.
   * @return {Promise<string>} Generated response text.
   */
  private async getResponseText(response: Response): Promise<string> {
    let result: unknown;
    try {
      result = await response.json();
    } catch {
      console.error("Gemini analysis returned invalid JSON", {
        status: response.status,
      });
      throw new Error("Gemini analysis returned invalid JSON");
    }
    if (typeof result !== "object" || result === null) {
      throw new Error("Gemini analysis returned an invalid response");
    }
    const candidates = (result as GeminiApiResponse).candidates;
    const text = candidates?.[0]?.content?.parts?.find(
      (part) => typeof part.text === "string"
    )?.text;
    if (text === undefined) {
      throw new Error("Gemini analysis did not contain text");
    }
    return text;
  }
}
