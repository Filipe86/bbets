export interface TextGenerationRepository {
  generate(systemPrompt: string, userPrompt: string): Promise<string>;
}
