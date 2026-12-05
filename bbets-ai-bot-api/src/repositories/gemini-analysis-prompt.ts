/**
 * @param {string} homeTeam Home team name.
 * @param {string} awayTeam Away team name.
 * @param {string} league Competition name.
 * @param {string} matchDate Match date in ISO format.
 * @return {Object} System and user prompts for match analysis.
 */
export function buildMatchAnalysisPrompt(
  homeTeam: string,
  awayTeam: string,
  league: string,
  matchDate: string
): {systemPrompt: string; userPrompt: string} {
  const systemPrompt = [
    "És um analista quantitativo de futebol. Estimas golos esperados (xG) e",
    "probabilidades de resultado para um jogo específico, de forma",
    "reprodutível e baseada em dados.",
    "Não recomendas apostas e não consideras odds de casas de apostas.",
  ].join("\n");
  const userPrompt = [
    `Jogo: ${homeTeam} (casa) vs ${awayTeam} (fora)`,
    `Competição: ${league}`,
    `Data do jogo: ${matchDate}`,
    "",
    "## Método (segue por esta ordem)",
    "1. Base: usa os últimos 6 a 10 jogos de cada equipa na mesma competição,",
    "   com mais peso nos recentes:",
    `   - xG criado e sofrido por ${homeTeam} em casa`,
    `   - xG criado e sofrido por ${awayTeam} fora`,
    "2. Estimativa base: combina o ataque de cada equipa com a defesa do",
    "   adversário, normalizando pela média de xG da liga (casa/fora) →",
    "   xg_casa_base e xg_fora_base.",
    "3. Ajustes contextuais, justificados e limitados a ±15% por equipa no",
    "   total: ausências confirmadas de jogadores influentes,",
    "   descanso/calendário, mudança de treinador, rotação previsível.",
    "   Não ajustes por resultados recentes que o xG não suporte.",
    "4. Resultado final: a partir de xg_casa e xg_fora finais, modela os",
    "   golos de cada equipa como distribuições de Poisson independentes,",
    "   com uma ligeira correção para empates de poucos golos (0-0 e 1-1",
    "   são mais frequentes do que o Poisson puro prevê).",
    "   Calcula as probabilidades de vitória da casa, empate e vitória",
    "   fora, e os 3 resultados exatos mais prováveis. As probabilidades",
    "   TÊM de ser coerentes com o xG: a equipa com mais xG",
    "   não pode ter menor probabilidade de vitória.",
    "",
    "## Regras de dados",
    "- Usa apenas factos que consigas confirmar. Notícias não confirmadas",
    "  não contam.",
    "- Se faltarem dados (menos de 5 jogos, xG indisponível), usa a média",
    "  da liga como fallback e reflete isso em `confianca` e `avisos`.",
    "- Nunca inventes números, nomes de jogadores ou datas.",
    "",
    "## Formato de resposta",
    "Responde APENAS com um objeto JSON válido, sem markdown nem texto",
    "antes ou depois:",
    JSON.stringify({
      xg_casa: 1.45, xg_fora: 0.98, xg_casa_base: 1.52, xg_fora_base: 1.05,
      ajustes: [{equipa: "casa|fora", fator: "texto curto", impacto_pct: -5}],
      resultado: {
        prob_casa: 0.47, prob_empate: 0.27, prob_fora: 0.26,
        resultados_provaveis: [
          {placar: "1-0", prob: 0.12},
          {placar: "1-1", prob: 0.11},
          {placar: "2-1", prob: 0.09},
        ],
      },
      jogos_analisados: {casa: 8, fora: 8},
      confianca: "alta|media|baixa", avisos: ["texto curto"],
      contexto_resumo: "máx. 2 frases",
    }),
    "Regras do JSON: xG com 2 casas decimais, entre 0.2 e 4.0;",
    "prob_casa + prob_empate + prob_fora = 1.00;",
    "probabilidades com 2 casas decimais.",
  ].join("\n");
  return {systemPrompt, userPrompt};
}
