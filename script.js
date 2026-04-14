const GAME_TIME = 60;
const NORMAL_SCORE = 10;
const RARE_SCORE = 30;
const SLOW_DURATION_MS = 3000;
const BASE_PLAYER_SPEED = 360;

const foodTypes = [
  { kind: "normal", emoji: "🍣", score: NORMAL_SCORE, weight: 66 },
  { kind: "rare", emoji: "🍰", score: RARE_SCORE, weight: 12 },
  { kind: "spicy", emoji: "🌶", score: 0, weight: 22 }
];

const gameArea = document.getElementById("gameArea");
const playerEl = document.getElementById("player");
const scoreEl = document.getElementById("score");
const timeEl = document.getElementById("time");
const statusEl = document.getElementById("status");
const startBtn = document.getElementById("startBtn");
const retryBtn = document.getElementById("retryBtn");
const resultEl = document.getElementById("result");

const state = {
  running: false,
  score: 0,
  timeLeft: GAME_TIME,
  foods: [],
  keys: { left: false, right: false },
  playerX: 0,
  playerSpeedFactor: 1,
  spawnTimer: 0,
  elapsed: 0
};

let rafId = null;
let countdownId = null;
let lastTs = 0;

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

function weightedFoodPick() {
  const progress = 1 - state.timeLeft / GAME_TIME;
  const dynamicSpicyWeight = 22 + progress * 14;
  const dynamic = foodTypes.map((f) => {
    if (f.kind === "spicy") {
      return { ...f, weight: dynamicSpicyWeight };
    }
    return f;
  });

  const total = dynamic.reduce((sum, f) => sum + f.weight, 0);
  let roll = Math.random() * total;
  for (const f of dynamic) {
    roll -= f.weight;
    if (roll <= 0) return f;
  }
  return dynamic[0];
}

function setStatus(text, isDanger = false) {
  statusEl.textContent = text;
  statusEl.style.color = isDanger ? "#c62828" : "#2f2a26";
}

function updateHud() {
  scoreEl.textContent = String(state.score);
  timeEl.textContent = String(state.timeLeft);
}

function updatePlayerDom() {
  playerEl.style.left = `${state.playerX}px`;
}

function clearFoods() {
  for (const food of state.foods) {
    food.el.remove();
  }
  state.foods = [];
}

function createFood() {
  const picked = weightedFoodPick();
  const areaWidth = gameArea.clientWidth;
  const x = rand(0, areaWidth - 34);
  const progress = 1 - state.timeLeft / GAME_TIME;
  const speed = rand(120, 185) + progress * 120;

  const el = document.createElement("div");
  el.className = "food";
  el.textContent = picked.emoji;
  el.style.left = `${x}px`;
  el.style.top = "-34px";
  gameArea.appendChild(el);

  state.foods.push({
    kind: picked.kind,
    score: picked.score,
    x,
    y: -34,
    speed,
    el
  });
}

function applySpicyEffect() {
  state.playerSpeedFactor = 0.5;
  setStatus("辛い! 3秒スローダウン中", true);
  window.clearTimeout(applySpicyEffect.timerId);
  applySpicyEffect.timerId = window.setTimeout(() => {
    if (!state.running) return;
    state.playerSpeedFactor = 1;
    setStatus("プレイ中");
  }, SLOW_DURATION_MS);
}
applySpicyEffect.timerId = null;

function plateRect() {
  // 皿のみを当たり判定にする
  const playerWidth = playerEl.clientWidth;
  const px = state.playerX - playerWidth / 2;
  return {
    left: px + 4,
    right: px + 84,
    top: gameArea.clientHeight - 20 - 92,
    bottom: gameArea.clientHeight - 20 - 76
  };
}

function catchCheck(food) {
  const plate = plateRect();
  const cx = food.x + 17;
  const cy = food.y + 17;
  return cx >= plate.left && cx <= plate.right && cy >= plate.top && cy <= plate.bottom;
}

function updatePlayer(deltaSec) {
  const direction = (state.keys.right ? 1 : 0) - (state.keys.left ? 1 : 0);
  const speed = BASE_PLAYER_SPEED * state.playerSpeedFactor;
  state.playerX += direction * speed * deltaSec;

  const half = playerEl.clientWidth / 2;
  const min = half;
  const max = gameArea.clientWidth - half;
  if (state.playerX < min) state.playerX = min;
  if (state.playerX > max) state.playerX = max;
  updatePlayerDom();
}

function updateFoods(deltaSec) {
  for (let i = state.foods.length - 1; i >= 0; i -= 1) {
    const food = state.foods[i];
    food.y += food.speed * deltaSec;

    if (catchCheck(food)) {
      if (food.kind === "spicy") {
        applySpicyEffect();
      } else {
        state.score += food.score;
      }
      food.el.remove();
      state.foods.splice(i, 1);
      continue;
    }

    if (food.y > gameArea.clientHeight + 40) {
      food.el.remove();
      state.foods.splice(i, 1);
      continue;
    }

    food.el.style.top = `${food.y}px`;
  }
}

function updateSpawn(deltaSec) {
  const progress = 1 - state.timeLeft / GAME_TIME;
  const interval = Math.max(0.2, 0.72 - progress * 0.4);
  state.spawnTimer += deltaSec;
  while (state.spawnTimer >= interval) {
    state.spawnTimer -= interval;
    createFood();
  }
}

function tick(ts) {
  if (!state.running) return;
  if (!lastTs) lastTs = ts;
  const deltaSec = Math.min(0.033, (ts - lastTs) / 1000);
  lastTs = ts;

  state.elapsed += deltaSec;
  updatePlayer(deltaSec);
  updateSpawn(deltaSec);
  updateFoods(deltaSec);
  updateHud();
  rafId = window.requestAnimationFrame(tick);
}

function stopGame() {
  state.running = false;
  if (rafId) window.cancelAnimationFrame(rafId);
  if (countdownId) window.clearInterval(countdownId);
  window.clearTimeout(applySpicyEffect.timerId);
  setStatus("終了");
  retryBtn.disabled = false;
  startBtn.disabled = false;
  resultEl.classList.remove("hidden");
  resultEl.innerHTML = `<strong>ゲーム終了!</strong> 最終スコアは <strong>${state.score}</strong> 点でした。`;
}

function startGame() {
  clearFoods();
  state.running = true;
  state.score = 0;
  state.timeLeft = GAME_TIME;
  state.elapsed = 0;
  state.spawnTimer = 0;
  state.playerSpeedFactor = 1;
  state.playerX = gameArea.clientWidth / 2;
  lastTs = 0;

  resultEl.classList.add("hidden");
  startBtn.disabled = true;
  retryBtn.disabled = true;
  setStatus("プレイ中");
  updateHud();
  updatePlayerDom();

  countdownId = window.setInterval(() => {
    state.timeLeft -= 1;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      updateHud();
      stopGame();
    }
  }, 1000);

  rafId = window.requestAnimationFrame(tick);
}

function handleKey(key, isDown) {
  if (key === "ArrowLeft" || key.toLowerCase() === "a") {
    state.keys.left = isDown;
  }
  if (key === "ArrowRight" || key.toLowerCase() === "d") {
    state.keys.right = isDown;
  }
}

window.addEventListener("keydown", (e) => {
  handleKey(e.key, true);
});

window.addEventListener("keyup", (e) => {
  handleKey(e.key, false);
});

startBtn.addEventListener("click", () => {
  if (!state.running) startGame();
});

retryBtn.addEventListener("click", () => {
  if (!state.running) startGame();
});

function init() {
  state.playerX = gameArea.clientWidth / 2;
  updateHud();
  updatePlayerDom();
}

window.addEventListener("resize", () => {
  const half = playerEl.clientWidth / 2;
  const min = half;
  const max = gameArea.clientWidth - half;
  if (state.playerX < min) state.playerX = min;
  if (state.playerX > max) state.playerX = max;
  updatePlayerDom();
});

init();
