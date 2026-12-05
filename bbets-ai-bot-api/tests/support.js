exports.makeCandidate = (overrides = {}) => ({
  league: "League",
  kickoffTime: "20:00",
  match: "Home - Away",
  tip: "1",
  probabilities: [0.6, 0.2, 0.2],
  allAverageOdds: [2.2, 3.3, 3.4],
  probability: 0.6,
  fairProbability: 0.45,
  overround: 0.1,
  averageOdds: 2.2,
  expectedValue: 0.32,
  kelly: 0.1,
  ...overrides,
});

exports.makeAnalysis = (overrides = {}) => ({
  xgHome: 1.5,
  xgAway: 1,
  probabilities: [0.5, 0.25, 0.25],
  modelProbabilities: [0.5, 0.25, 0.25],
  likelyResults: [{score: "1-0", probability: 0.2}],
  summary: "Context",
  ...overrides,
});

exports.makeEstimate = () => ({
  xgHome: 1.5,
  xgAway: 1,
  modelProbabilities: [0.5, 0.25, 0.25],
  likelyResults: [{score: "1-0", probability: 0.2}],
  summary: "Context",
});

exports.makeNotifier = () => ({
  maxMessageLength: 4096,
  messages: [],
  async send(chatId, text) {
    this.messages.push({chatId, text});
  },
});

exports.makeMatchRow = (result = "") => {
  const cells = [
    "<script>mf_usertime('20:00')</script>",
    "<img title=\"League\"> Home - Away",
    "ignored",
    "60%", "20%", "20%", "1",
    "ignored", "ignored",
    "2.2", "3.3", "3.4", result,
  ];
  return `<tr style="background-color:#EFEFEF">${cells.map((cell) =>
    `<td>${cell}</td>`
  ).join("")}</tr>`;
};

exports.validEstimatePayload = () => ({
  xg_casa: 1.5,
  xg_fora: 1,
  contexto_resumo: "Context",
  resultado: {
    prob_casa: 0.5,
    prob_empate: 0.25,
    prob_fora: 0.25,
    resultados_provaveis: [
      {placar: "1-0", prob: 0.2},
      {placar: "1-1", prob: 0.15},
      {placar: "2-1", prob: 0.1},
    ],
  },
});
