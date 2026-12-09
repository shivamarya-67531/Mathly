"use strict";

const STORAGE_KEY = "mathly-performance-v1";
const THEME_STORAGE_KEY = "mathly-theme";
const OPERATIONS = ["+", "-", "*", "/"];
const OPERATION_LABELS = { "+": "Addition", "-": "Subtraction", "*": "Multiplication", "/": "Division" };
const OPERATION_DISPLAY = { "+": "+", "-": "−", "*": "×", "/": "÷" };
const DIFFICULTIES = { basic: { label: "Basic", max: 20 }, medium: { label: "Medium", max: 50 }, hard: { label: "Hard", max: 100 } };
const QUOTES = [
  "Small steps every day add up to big things.",
  "A curious mind is a powerful mind.",
  "Every answer begins with giving it a try.",
  "Progress is just practice you can feel.",
  "You’re capable of more than you think.",
  "Make a little room for a little wonder.",
  "The more you try, the more you grow."
];

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const elements = {
  operationModes: $$(".segment"),
  operationOptions: $$(".operation-option"),
  variableOptions: $$(".choice-card"),
  difficultyOptions: $$(".difficulty-option"),
  gameModeOptions: $$(".game-mode-card"),
  modeDetail: $("#modeDetail"),
  modeLength: $("#modeLength"),
  modeLengthLabel: $("#modeLengthLabel"),
  startGame: $("#startGame"),
  dailyChallenge: $("#dailyChallenge"),
  game: $("#game"),
  setup: $("#play"),
  questionPanel: $("#questionPanel"),
  resultsPanel: $("#resultsPanel"),
  answerForm: $("#answerForm"),
  answerInput: $("#answerInput"),
  submitAnswer: $("#submitAnswer"),
  nextQuestion: $("#nextQuestion"),
  feedbackMessage: $("#feedbackMessage"),
  scoreValue: $("#scoreValue"),
  correctValue: $("#correctValue"),
  incorrectValue: $("#incorrectValue"),
  accuracyValue: $("#accuracyValue"),
  timerValue: $("#timerValue"),
  timerLabel: $("#timerLabel"),
  progressArea: $("#progressArea"),
  progressLabel: $("#progressLabel"),
  progressPercent: $("#progressPercent"),
  progressBar: $("#progressBar"),
  questionNumber: $("#questionNumber"),
  questionExpression: $("#questionExpression"),
  streakPill: $("#streakPill"),
  streakValue: $("#streakValue"),
  sessionLabel: $("#sessionLabel"),
  questionHelp: $("#questionHelp"),
  bestScore: $("#bestScore"),
  bestMeta: $("#bestMeta"),
  bestProgress: $("#bestProgress"),
  leaderboardList: $("#leaderboardList"),
  soundToggle: $("#soundToggle"),
  themeToggle: $("#themeToggle"),
  themeIcon: $("#themeIcon")
};

const config = {
  operationMode: "single",
  operations: ["+"],
  variables: 3,
  difficulty: "basic",
  gameMode: "practice",
  length: 60
};
let game = null;
let ticker = null;
let soundEnabled = true;
let savedData = loadSavedData();

function loadSavedData() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      bestScore: Number.isFinite(stored.bestScore) ? stored.bestScore : 0,
      runs: Array.isArray(stored.runs) ? stored.runs.filter(isValidRun).slice(0, 5) : []
    };
  } catch (error) {
    console.warn("Mathly could not read saved scores.", error);
    return { bestScore: 0, runs: [] };
  }
}

function isValidRun(run) {
  return run && Number.isFinite(run.score) && Number.isFinite(run.accuracy)
    && typeof run.mode === "string" && typeof run.date === "string";
}

function persistData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedData));
  } catch (error) {
    console.warn("Mathly could not save this score.", error);
  }
}

function loadThemePreference() {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === "dark";
  } catch (error) {
    console.warn("Mathly could not read the theme preference.", error);
    return false;
  }
}

function applyTheme(isDark, persist = false) {
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  elements.themeToggle.setAttribute("aria-pressed", String(isDark));
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";
  elements.themeToggle.setAttribute("aria-label", label);
  elements.themeToggle.title = label;
  elements.themeIcon.textContent = isDark ? "☀" : "☾";

  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
    } catch (error) {
      console.warn("Mathly could not save the theme preference.", error);
    }
  }
}

function selectButton(buttons, selectedButton) {
  buttons.forEach((button) => {
    const selected = button === selectedButton;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

function renderOperationMode() {
  elements.operationModes.forEach((button) => {
    const selected = button.dataset.operationMode === config.operationMode;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

function setOperationMode(mode) {
  config.operationMode = mode;
  renderOperationMode();
  if (mode === "all") config.operations = [...OPERATIONS];
  if (mode === "single") config.operations = [config.operations[0] || "+"];
  if (mode === "multiple" && config.operations.length < 2) {
    config.operations = [config.operations[0] || "+", OPERATIONS.find((operation) => operation !== config.operations[0])];
  }
  renderOperations();
}

function renderOperations() {
  elements.operationOptions.forEach((button) => {
    const selected = config.operations.includes(button.dataset.operation);
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
    button.disabled = config.operationMode === "all";
  });
}

function handleOperationClick(button) {
  const operation = button.dataset.operation;
  if (config.operationMode === "all") return;
  if (config.operationMode === "single") {
    config.operations = [operation];
  } else {
    if (config.operations.includes(operation)) {
      if (config.operations.length === 2) {
        button.classList.add("shake");
        window.setTimeout(() => button.classList.remove("shake"), 300);
        return;
      }
      config.operations = config.operations.filter((item) => item !== operation);
    } else {
      config.operations.push(operation);
    }
  }
  renderOperations();
}

function updateModeLength() {
  const options = config.gameMode === "timed" ? [30, 60, 120] : [10, 20, 50];
  const label = config.gameMode === "timed" ? "Choose a time" : "Choose questions";
  const suffix = config.gameMode === "timed" ? "seconds" : "questions";
  elements.modeLengthLabel.textContent = label;
  elements.modeLength.innerHTML = options.map((value) => `<option value="${value}">${value} ${suffix}</option>`).join("");
  config.length = config.gameMode === "timed" ? 60 : 10;
  elements.modeDetail.hidden = config.gameMode === "practice";
}

function startWithConfig(overrides = {}) {
  Object.assign(config, overrides);
  if (overrides.operations) config.operations = [...overrides.operations];
  if (overrides.operationMode) {
    renderOperationMode();
    renderOperations();
  }
  if (overrides.variables) selectButton(elements.variableOptions, elements.variableOptions.find((button) => Number(button.dataset.variables) === config.variables));
  if (overrides.difficulty) selectButton(elements.difficultyOptions, elements.difficultyOptions.find((button) => button.dataset.difficulty === config.difficulty));
  if (overrides.gameMode) {
    selectButton(elements.gameModeOptions, elements.gameModeOptions.find((button) => button.dataset.gameMode === config.gameMode));
    updateModeLength();
  }
  if (overrides.length) {
    config.length = overrides.length;
    elements.modeLength.value = String(config.length);
  }
  beginGame();
}

function beginGame() {
  window.clearInterval(ticker);
  const startedAt = Date.now();
  game = {
    startedAt,
    questionStartedAt: startedAt,
    question: null,
    attempted: 0,
    correct: 0,
    incorrect: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    responseTimes: [],
    completed: false,
    remaining: config.gameMode === "timed" ? config.length : null
  };
  elements.setup.hidden = true;
  elements.game.hidden = false;
  elements.questionPanel.hidden = false;
  elements.resultsPanel.hidden = true;
  elements.sessionLabel.textContent = `${modeName(config.gameMode)} · ${DIFFICULTIES[config.difficulty].label}`;
  elements.timerLabel.textContent = config.gameMode === "timed" ? "Time left" : "Time";
  elements.questionHelp.textContent = config.gameMode === "timed" ? "Keep an eye on the clock" : "Take your time";
  elements.progressArea.hidden = config.gameMode === "practice";
  elements.answerInput.disabled = false;
  elements.submitAnswer.disabled = false;
  updateMetrics();
  nextQuestion();
  if (config.gameMode === "timed") {
    updateCountdown();
    ticker = window.setInterval(updateCountdown, 250);
  }
  else ticker = window.setInterval(updateElapsed, 500);
  elements.game.scrollIntoView({ behavior: "smooth", block: "start" });
  window.setTimeout(() => elements.answerInput.focus({ preventScroll: true }), 350);
}

function modeName(mode) {
  return ({ practice: "Practice", timed: "Timed challenge", questions: "Question challenge" })[mode];
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function evaluateExpression(numbers, operators) {
  let total = 0;
  let term = numbers[0];
  for (let index = 0; index < operators.length; index += 1) {
    const operator = operators[index];
    const value = numbers[index + 1];
    if (operator === "+") {
      total += term;
      term = value;
    } else if (operator === "-") {
      total += term;
      term = -value;
    } else if (operator === "*") {
      term *= value;
    } else {
      if (value === 0 || term % value !== 0) return null;
      term /= value;
    }
    if (!Number.isSafeInteger(term) || Math.abs(term) > 100000) return null;
  }
  const answer = total + term;
  return Number.isSafeInteger(answer) && Math.abs(answer) <= 100000 ? answer : null;
}

function createQuestion() {
  const max = DIFFICULTIES[config.difficulty].max;
  const count = config.variables;
  for (let attempt = 0; attempt < 1200; attempt += 1) {
    const operators = Array.from({ length: count - 1 }, () => config.operations[randomInt(0, config.operations.length - 1)]);
    if (config.difficulty === "hard" && count > 2 && config.operationMode !== "single"
      && config.operations.length > 1 && new Set(operators).size < 2) continue;
    const numbers = [randomInt(1, max)];
    let total = 0;
    let term = numbers[0];
    for (const operator of operators) {
      let value;
      if (operator === "+") {
        total += term;
        value = randomInt(1, max);
        term = value;
      } else if (operator === "-") {
        total += term;
        value = randomInt(1, max);
        term = -value;
      } else if (operator === "*") {
        const multiplierMax = Math.max(1, Math.min(max, Math.floor(100000 / Math.max(1, Math.abs(term)))));
        value = randomInt(1, multiplierMax);
        term *= value;
      } else {
        const divisors = [];
        for (let divisor = 1; divisor <= Math.min(max, Math.abs(term)); divisor += 1) {
          if (Math.abs(term) % divisor === 0) divisors.push(divisor);
        }
        value = divisors[randomInt(0, divisors.length - 1)];
        term /= value;
      }
      numbers.push(value);
    }
    const answer = evaluateExpression(numbers, operators);
    if (answer !== null) return { numbers, operators, answer };
  }
  throw new Error("Could not generate a valid math question. Please try a simpler configuration.");
}

function formatQuestion(question) {
  return question.numbers.map((number, index) => {
    const value = `<span class="math-number">${number}</span>`;
    if (index === 0) return value;
    return `<span class="math-op">${OPERATION_DISPLAY[question.operators[index - 1]]}</span>${value}`;
  }).join("");
}

function nextQuestion() {
  if (!game || game.completed) return;
  game.question = createQuestion();
  game.questionStartedAt = Date.now();
  elements.questionNumber.textContent = `QUESTION ${game.attempted + 1}${config.gameMode === "questions" ? ` OF ${config.length}` : ""}`;
  elements.questionExpression.innerHTML = `${formatQuestion(game.question)}<span class="math-op">=</span><span class="math-number">?</span>`;
  elements.answerInput.value = "";
  elements.answerInput.disabled = false;
  elements.submitAnswer.disabled = false;
  elements.feedbackMessage.textContent = "";
  elements.feedbackMessage.className = "feedback-message";
  elements.nextQuestion.hidden = true;
  elements.answerForm.hidden = false;
  updateProgress();
  window.setTimeout(() => elements.answerInput.focus({ preventScroll: true }), 0);
}

function submitAnswer(event) {
  event.preventDefault();
  if (!game || game.completed || !game.question || elements.submitAnswer.disabled) return;
  const rawAnswer = elements.answerInput.value.trim();
  if (rawAnswer === "") {
    elements.feedbackMessage.textContent = "Type an answer first — you’ve got this.";
    elements.feedbackMessage.className = "feedback-message incorrect";
    elements.answerInput.focus();
    return;
  }
  const answer = Number(rawAnswer);
  if (!Number.isSafeInteger(answer)) {
    elements.feedbackMessage.textContent = "Please enter a whole-number answer.";
    elements.feedbackMessage.className = "feedback-message incorrect";
    elements.answerInput.focus();
    return;
  }
  const responseTime = (Date.now() - game.questionStartedAt) / 1000;
  game.responseTimes.push(responseTime);
  game.attempted += 1;
  if (answer === game.question.answer) {
    game.correct += 1;
    game.streak += 1;
    game.bestStreak = Math.max(game.bestStreak, game.streak);
    game.score += 10 + Math.min(game.streak - 1, 5);
    elements.feedbackMessage.textContent = game.streak > 2 ? `That’s right! ${game.streak} in a row — amazing!` : "That’s right! Look at you go.";
    elements.feedbackMessage.className = "feedback-message correct";
    playTone(true);
  } else {
    game.incorrect += 1;
    game.streak = 0;
    elements.feedbackMessage.innerHTML = `Not quite — the answer is <span class="answer-reveal">${game.question.answer}</span>. You’re learning with every try.`;
    elements.feedbackMessage.className = "feedback-message incorrect";
    playTone(false);
  }
  elements.answerInput.disabled = true;
  elements.submitAnswer.disabled = true;
  elements.nextQuestion.hidden = config.gameMode === "questions" && game.attempted >= config.length;
  updateMetrics();
  updateProgress();
  if (config.gameMode === "questions" && game.attempted >= config.length) {
    window.setTimeout(finishGame, 900);
  }
}

function updateMetrics() {
  if (!game) return;
  const accuracy = game.attempted ? Math.round((game.correct / game.attempted) * 100) : null;
  elements.scoreValue.textContent = String(game.score);
  elements.correctValue.textContent = String(game.correct);
  elements.incorrectValue.textContent = String(game.incorrect);
  elements.accuracyValue.textContent = accuracy === null ? "—" : `${accuracy}%`;
  elements.streakValue.textContent = String(game.streak);
  elements.streakPill.hidden = game.streak < 2;
  if (config.gameMode !== "timed") elements.timerValue.textContent = formatDuration((Date.now() - game.startedAt) / 1000);
}

function updateElapsed() {
  if (!game || game.completed) return;
  elements.timerValue.textContent = formatDuration((Date.now() - game.startedAt) / 1000);
}

function updateCountdown() {
  if (!game || game.completed) return;
  game.remaining = Math.max(0, config.length - (Date.now() - game.startedAt) / 1000);
  elements.timerValue.textContent = formatDuration(Math.ceil(game.remaining));
  if (game.remaining <= 0) finishGame();
}

function updateProgress() {
  if (!game || config.gameMode === "practice") return;
  const total = config.gameMode === "timed" ? Math.max(1, game.attempted + (game.question ? 1 : 0)) : config.length;
  const progress = config.gameMode === "timed" ? 0 : Math.min(100, (game.attempted / total) * 100);
  if (config.gameMode === "timed") {
    elements.progressLabel.textContent = `${game.attempted} ${game.attempted === 1 ? "question" : "questions"} answered`;
    elements.progressPercent.textContent = `${Math.ceil(game.remaining || 0)}s left`;
  } else {
    elements.progressLabel.textContent = `Question ${Math.min(game.attempted + 1, config.length)} of ${config.length}`;
    elements.progressPercent.textContent = `${Math.round(progress)}%`;
  }
  elements.progressBar.style.width = `${progress}%`;
}

function formatDuration(seconds) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  return `${minutes}:${String(safeSeconds % 60).padStart(2, "0")}`;
}

function finishGame() {
  if (!game || game.completed) return;
  game.completed = true;
  window.clearInterval(ticker);
  if (config.gameMode === "timed") {
    elements.timerValue.textContent = "0:00";
    elements.answerInput.disabled = true;
    elements.submitAnswer.disabled = true;
  }
  const totalSeconds = (Date.now() - game.startedAt) / 1000;
  const accuracy = game.attempted ? Math.round((game.correct / game.attempted) * 100) : 0;
  const average = game.responseTimes.length ? game.responseTimes.reduce((sum, item) => sum + item, 0) / game.responseTimes.length : 0;
  const run = {
    score: game.score,
    accuracy,
    correct: game.correct,
    attempted: game.attempted,
    mode: modeName(config.gameMode),
    difficulty: DIFFICULTIES[config.difficulty].label,
    date: new Date().toISOString(),
    duration: Math.round(totalSeconds)
  };
  savedData.runs.push(run);
  savedData.runs.sort((first, second) => second.score - first.score || new Date(second.date) - new Date(first.date));
  savedData.runs = savedData.runs.slice(0, 5);
  savedData.bestScore = Math.max(savedData.bestScore, game.score);
  persistData();
  renderPerformance();
  const messages = accuracy >= 90 ? ["Mathly Master!", "Excellent! You're a Mathly Master!"] :
    accuracy >= 70 ? ["Great work!", "Great work! Keep improving!"] :
      accuracy >= 40 ? ["Good attempt!", "Good attempt! Practice makes perfect."] :
        ["Look at you showing up!", "Keep practicing. You can do better every time!"];
  $("#resultsTitle").textContent = messages[0];
  $("#resultsMessage").textContent = messages[1];
  $("#resultsScore").innerHTML = `${game.score} <span>points</span>`;
  $("#resultQuestions").textContent = String(game.attempted);
  $("#resultCorrect").textContent = String(game.correct);
  $("#resultIncorrect").textContent = String(game.incorrect);
  $("#resultAccuracy").textContent = `${accuracy}%`;
  $("#resultAverage").textContent = `${average.toFixed(1)}s`;
  $("#resultTime").textContent = formatDuration(totalSeconds);
  $("#resultBest").textContent = String(savedData.bestScore);
  elements.questionPanel.hidden = true;
  elements.resultsPanel.hidden = false;
  elements.progressArea.hidden = true;
}

function renderPerformance() {
  elements.bestScore.innerHTML = `${savedData.bestScore || "—"}<small> pts</small>`;
  const latestRun = savedData.runs[0];
  elements.bestMeta.textContent = latestRun ? `${latestRun.accuracy}% accuracy · ${latestRun.difficulty}` : "Your next best could be your first.";
  elements.bestProgress.style.width = `${Math.min(savedData.bestScore, 100)}%`;
  if (savedData.runs.length === 0) {
    elements.leaderboardList.innerHTML = '<div class="empty-leaderboard"><span>✧</span><p>Your first great run is waiting.</p><a href="#play">Play a game →</a></div>';
    return;
  }
  elements.leaderboardList.innerHTML = savedData.runs.map((run, index) => {
    const date = new Date(run.date);
    const dateText = Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    return `<div class="leaderboard-row"><span class="rank-badge">${index + 1}</span><span class="run-info"><strong>${escapeHTML(run.mode)} · ${escapeHTML(run.difficulty)}</strong><small>${run.accuracy}% accuracy · ${run.correct}/${run.attempted} correct</small></span><span class="run-score">${run.score}</span><span class="run-date">${escapeHTML(dateText)}</span></div>`;
  }).join("");
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function playTone(correct) {
  if (!soundEnabled) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  const context = new AudioContextClass();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.type = "sine";
  oscillator.frequency.value = correct ? 660 : 240;
  gain.gain.setValueAtTime(0.06, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.18);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.18);
  oscillator.onended = () => context.close();
}

function goToSetup() {
  window.clearInterval(ticker);
  elements.game.hidden = true;
  elements.setup.hidden = false;
  elements.setup.scrollIntoView({ behavior: "smooth", block: "start" });
}

function setDailyQuote() {
  const now = new Date();
  const dayIndex = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 0)) / 86400000);
  $("#dailyQuote").textContent = QUOTES[dayIndex % QUOTES.length];
}

elements.operationModes.forEach((button) => button.addEventListener("click", () => setOperationMode(button.dataset.operationMode)));
elements.operationOptions.forEach((button) => button.addEventListener("click", () => handleOperationClick(button)));
elements.variableOptions.forEach((button) => button.addEventListener("click", () => {
  config.variables = Number(button.dataset.variables);
  selectButton(elements.variableOptions, button);
}));
elements.difficultyOptions.forEach((button) => button.addEventListener("click", () => {
  config.difficulty = button.dataset.difficulty;
  selectButton(elements.difficultyOptions, button);
}));
elements.gameModeOptions.forEach((button) => button.addEventListener("click", () => {
  config.gameMode = button.dataset.gameMode;
  selectButton(elements.gameModeOptions, button);
  updateModeLength();
}));
elements.modeLength.addEventListener("change", () => { config.length = Number(elements.modeLength.value); });
elements.startGame.addEventListener("click", () => startWithConfig());
elements.dailyChallenge.addEventListener("click", () => startWithConfig({
  operationMode: "all", operations: [...OPERATIONS], variables: 4, difficulty: "medium", gameMode: "questions", length: 10
}));
elements.answerForm.addEventListener("submit", submitAnswer);
elements.nextQuestion.addEventListener("click", nextQuestion);
$("#restartGame").addEventListener("click", () => beginGame());
$("#backToSetup").addEventListener("click", goToSetup);
$("#playAgain").addEventListener("click", () => beginGame());
$("#changeDifficulty").addEventListener("click", goToSetup);
$("#returnHome").addEventListener("click", () => {
  goToSetup();
  $("#home").scrollIntoView({ behavior: "smooth", block: "start" });
});
elements.soundToggle.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  elements.soundToggle.setAttribute("aria-pressed", String(soundEnabled));
  elements.soundToggle.setAttribute("aria-label", soundEnabled ? "Mute sound effects" : "Enable sound effects");
});
elements.themeToggle.addEventListener("click", () => {
  applyTheme(document.documentElement.dataset.theme !== "dark", true);
});
$("#menuToggle").addEventListener("click", (event) => {
  const menu = $("#mainNav");
  const open = menu.classList.toggle("open");
  event.currentTarget.setAttribute("aria-expanded", String(open));
});
$$(".nav-link, .header-cta").forEach((link) => link.addEventListener("click", () => {
  $("#mainNav").classList.remove("open");
  $("#menuToggle").setAttribute("aria-expanded", "false");
}));

applyTheme(loadThemePreference());
setDailyQuote();
updateModeLength();
renderPerformance();
