const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const playerHealthEl = document.getElementById("playerHealth");
const enemyHealthEl = document.getElementById("enemyHealth");
const statusTextEl = document.getElementById("statusText");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const HORIZON = HEIGHT * 0.28;
const GROUND_TOP = HORIZON;

const ARENA_LIMIT = 220;
const PLAYER_SPEED = 2.9;
const ENEMY_SPEED = 1.6;
const BULLET_SPEED = 8.2;
const SHOOT_COOLDOWN_MS = 260;
const ENEMY_SHOOT_COOLDOWN_MS = 480;
const PROJECTILE_DAMAGE = 12;

let gameOver = false;

const keys = {
  ArrowUp: false,
  ArrowDown: false,
  ArrowLeft: false,
  ArrowRight: false
};

const player = {
  x: -90,
  y: 140,
  radius: 12,
  hp: 100,
  color: "#59f0ff",
  cooldown: 0
};

const enemy = {
  x: 90,
  y: 100,
  radius: 12,
  hp: 100,
  color: "#ff6f7d",
  cooldown: 0
};

const bullets = [];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function toScreen(x, y) {
  const depth = clamp(y, 20, 260) / 260;
  const scale = 0.6 + depth * 0.95;
  const sx = WIDTH / 2 + x * scale * 1.8;
  const sy = GROUND_TOP + y * 1.25;
  return { x: sx, y: sy, scale };
}

function drawArena() {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, "#1a3159");
  sky.addColorStop(1, "#10203d");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HORIZON);

  const floor = ctx.createLinearGradient(0, GROUND_TOP, 0, HEIGHT);
  floor.addColorStop(0, "#313f67");
  floor.addColorStop(1, "#131a2e");
  ctx.fillStyle = floor;
  ctx.fillRect(0, GROUND_TOP, WIDTH, HEIGHT - GROUND_TOP);

  ctx.strokeStyle = "rgba(190, 210, 255, 0.18)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 11; i += 1) {
    const t = i / 10;
    const y = GROUND_TOP + t * t * (HEIGHT - GROUND_TOP - 24);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
    ctx.stroke();
  }

  for (let x = -ARENA_LIMIT; x <= ARENA_LIMIT; x += 40) {
    const near = toScreen(x, 240);
    const far = toScreen(x, 0);
    ctx.beginPath();
    ctx.moveTo(near.x, near.y);
    ctx.lineTo(far.x, far.y);
    ctx.stroke();
  }
}

function drawCharacter(entity) {
  const p = toScreen(entity.x, entity.y);
  const size = entity.radius * p.scale;

  ctx.save();
  ctx.translate(p.x, p.y - size * 1.1);

  ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
  ctx.beginPath();
  ctx.ellipse(0, size * 1.5, size * 0.9, size * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = entity.color;
  ctx.beginPath();
  ctx.roundRect(-size * 0.8, -size * 1.1, size * 1.6, size * 2.1, size * 0.35);
  ctx.fill();

  ctx.fillStyle = "#f2f7ff";
  ctx.beginPath();
  ctx.arc(0, -size * 1.5, size * 0.58, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#0d1322";
  ctx.fillRect(size * 0.15, -size * 0.12, size * 0.9, size * 0.2);
  ctx.restore();
}

function drawBullet(bullet) {
  const p = toScreen(bullet.x, bullet.y);
  const r = 3.4 * p.scale;
  ctx.fillStyle = bullet.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 8, r, 0, Math.PI * 2);
  ctx.fill();
}

function spawnBullet(from, target, isPlayer) {
  const dx = target.x - from.x;
  const dy = target.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  bullets.push({
    x: from.x,
    y: from.y,
    vx: (dx / len) * BULLET_SPEED,
    vy: (dy / len) * BULLET_SPEED,
    owner: isPlayer ? "player" : "enemy",
    color: isPlayer ? "#86f2ff" : "#ff9aa8"
  });
}

function tryPlayerShoot(now) {
  if (now < player.cooldown || gameOver) return;
  player.cooldown = now + SHOOT_COOLDOWN_MS;
  spawnBullet(player, enemy, true);
}

function enemyLogic(now) {
  if (gameOver) return;

  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy);

  if (dist > 85) {
    enemy.x += (dx / dist) * ENEMY_SPEED;
    enemy.y += (dy / dist) * ENEMY_SPEED;
  } else if (dist < 60) {
    enemy.x -= (dx / dist) * ENEMY_SPEED * 0.9;
    enemy.y -= (dy / dist) * ENEMY_SPEED * 0.9;
  }

  enemy.x = clamp(enemy.x, -ARENA_LIMIT, ARENA_LIMIT);
  enemy.y = clamp(enemy.y, 10, 240);

  if (now >= enemy.cooldown && dist < 210) {
    enemy.cooldown = now + ENEMY_SHOOT_COOLDOWN_MS + Math.random() * 280;
    spawnBullet(enemy, player, false);
  }
}

function updatePlayer() {
  if (gameOver) return;
  let vx = 0;
  let vy = 0;
  if (keys.ArrowLeft) vx -= PLAYER_SPEED;
  if (keys.ArrowRight) vx += PLAYER_SPEED;
  if (keys.ArrowUp) vy -= PLAYER_SPEED;
  if (keys.ArrowDown) vy += PLAYER_SPEED;

  player.x = clamp(player.x + vx, -ARENA_LIMIT, ARENA_LIMIT);
  player.y = clamp(player.y + vy, 10, 240);
}

function updateBullets() {
  for (let i = bullets.length - 1; i >= 0; i -= 1) {
    const b = bullets[i];
    b.x += b.vx;
    b.y += b.vy;

    const offArena = b.x < -ARENA_LIMIT - 40 || b.x > ARENA_LIMIT + 40 || b.y < -20 || b.y > 280;
    if (offArena) {
      bullets.splice(i, 1);
      continue;
    }

    if (b.owner === "player") {
      const d = Math.hypot(b.x - enemy.x, b.y - enemy.y);
      if (d < enemy.radius + 6) {
        enemy.hp = Math.max(0, enemy.hp - PROJECTILE_DAMAGE);
        bullets.splice(i, 1);
      }
    } else {
      const d = Math.hypot(b.x - player.x, b.y - player.y);
      if (d < player.radius + 6) {
        player.hp = Math.max(0, player.hp - PROJECTILE_DAMAGE);
        bullets.splice(i, 1);
      }
    }
  }
}

function updateUI() {
  playerHealthEl.textContent = `Player HP: ${player.hp}`;
  enemyHealthEl.textContent = `Enemy HP: ${enemy.hp}`;

  if (player.hp <= 0 && !gameOver) {
    gameOver = true;
    statusTextEl.textContent = "You lost. Press R to restart";
  } else if (enemy.hp <= 0 && !gameOver) {
    gameOver = true;
    statusTextEl.textContent = "You won! Press R to restart";
  }
}

function resetGame() {
  player.x = -90;
  player.y = 140;
  player.hp = 100;
  player.cooldown = 0;

  enemy.x = 90;
  enemy.y = 100;
  enemy.hp = 100;
  enemy.cooldown = 0;

  bullets.length = 0;
  gameOver = false;
  statusTextEl.textContent = "Fight!";
}

function draw() {
  drawArena();

  const entities = [player, enemy].sort((a, b) => a.y - b.y);
  for (const entity of entities) {
    drawCharacter(entity);
  }
  for (const bullet of bullets) {
    drawBullet(bullet);
  }
}

function tick(now) {
  updatePlayer();
  enemyLogic(now);
  updateBullets();
  updateUI();
  draw();
  requestAnimationFrame(tick);
}

window.addEventListener("keydown", (event) => {
  if (event.code === "Space") {
    event.preventDefault();
    tryPlayerShoot(performance.now());
    return;
  }
  if (event.code === "KeyR" && gameOver) {
    resetGame();
    return;
  }
  if (Object.prototype.hasOwnProperty.call(keys, event.key)) {
    event.preventDefault();
    keys[event.key] = true;
  }
});

window.addEventListener("keyup", (event) => {
  if (Object.prototype.hasOwnProperty.call(keys, event.key)) {
    event.preventDefault();
    keys[event.key] = false;
  }
});

if (!ctx.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function roundRect(x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    this.beginPath();
    this.moveTo(x + rr, y);
    this.arcTo(x + w, y, x + w, y + h, rr);
    this.arcTo(x + w, y + h, x, y + h, rr);
    this.arcTo(x, y + h, x, y, rr);
    this.arcTo(x, y, x + w, y, rr);
    this.closePath();
    return this;
  };
}

requestAnimationFrame(tick);
