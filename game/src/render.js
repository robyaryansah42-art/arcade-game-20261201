// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. All sprites are drawn from canvas paths (no image
// files): a glowing lantern-moth ship, spiked thorn-foes, gold sun motes, and a
// parallax starfield over nebula gradients. Text that holds a number is rebuilt
// only when the number changes, so a frame allocates nothing.
import { FIELD, FONT, LIVES, PALETTE, POWERUP } from './config.js';
import { KIND_BRAMBLE, KIND_CHARGER, KIND_WEAVER, POWER_RAPID, POWER_SHIELD, POWER_SPREAD } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 150, line: 32, bottom: 72 };
const HEART = 22;
const HEART_GAP = 8;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

/** Seeded-looking but fixed starfield: positions are pure functions of the index. */
function starPositions(count, width, height) {
  const stars = [];
  let s = 1234567;
  const next = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  for (let i = 0; i < count; i += 1) {
    stars.push({ x: next() * width, y: next() * height, r: 0.6 + next() * 1.7, tw: next() * Math.PI * 2, layer: i % 3 });
  }
  return stars;
}

const STARS = starPositions(150, FIELD.width, FIELD.height);

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const comboLabel = cachedLabel('COMBO x');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight = '') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawBackground(elapsed) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.55, PALETTE.skyMid);
    gradient.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Nebula blobs, slow-drifting.
    const blobs = [
      { x: 220 + Math.sin(elapsed * 0.07) * 30, y: 150, r: 260, color: PALETTE.nebulaPink },
      { x: 1050 + Math.cos(elapsed * 0.05) * 40, y: 420, r: 300, color: PALETTE.nebulaTeal },
      { x: 700, y: 90 + Math.sin(elapsed * 0.09) * 20, r: 200, color: PALETTE.nebulaGold },
    ];
    for (const blob of blobs) {
      const glow = context.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.r);
      glow.addColorStop(0, `${blob.color}22`);
      glow.addColorStop(1, `${blob.color}00`);
      context.fillStyle = glow;
      context.fillRect(blob.x - blob.r, blob.y - blob.r, blob.r * 2, blob.r * 2);
    }
    // Parallax stars: three layers drifting down at different speeds.
    for (const star of STARS) {
      const speed = [14, 30, 55][star.layer];
      const y = (star.y + elapsed * speed) % FIELD.height;
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(elapsed * 1.4 + star.tw));
      context.globalAlpha = alpha * (0.5 + star.layer * 0.25);
      context.fillStyle = '#dfe9ff';
      context.beginPath();
      context.arc(star.x, y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawShip(ship, elapsed) {
    const blink = ship.invulnerable > 0 && Math.floor(ship.invulnerable * 10) % 2 === 0;
    if (blink) return;
    const x = ship.x;
    const y = ship.y + Math.sin(elapsed * 3) * 1.5;
    // Glow.
    const glow = context.createRadialGradient(x, y, 4, x, y, 46);
    glow.addColorStop(0, '#7df9ff55');
    glow.addColorStop(1, '#7df9ff00');
    context.fillStyle = glow;
    context.fillRect(x - 46, y - 46, 92, 92);
    // Wings.
    context.fillStyle = '#2de2c5';
    context.beginPath();
    context.moveTo(x, y - 6);
    context.lineTo(x - 26, y + 12);
    context.lineTo(x - 12, y + 4);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(x, y - 6);
    context.lineTo(x + 26, y + 12);
    context.lineTo(x + 12, y + 4);
    context.closePath();
    context.fill();
    // Body: a little lantern dart.
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(x, y - 20);
    context.lineTo(x + 11, y + 8);
    context.lineTo(x, y + 14);
    context.lineTo(x - 11, y + 8);
    context.closePath();
    context.fill();
    // Core light.
    context.fillStyle = PALETTE.shipCore;
    context.beginPath();
    context.arc(x, y - 2, 5, 0, Math.PI * 2);
    context.fill();
    // Shield ring.
    if (ship.shield) {
      context.strokeStyle = '#f72585';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(x, y, 28 + Math.sin(elapsed * 5) * 2, 0, Math.PI * 2);
      context.stroke();
    }
    // Power-up timers as small bars under the ship.
    let barY = y + 26;
    if (ship.spreadTimer > 0) {
      context.fillStyle = '#7CFC98';
      context.fillRect(x - 18, barY, 36 * Math.min(1, ship.spreadTimer / POWERUP.duration), 4);
      barY += 7;
    }
    if (ship.rapidTimer > 0) {
      context.fillStyle = '#4cc9f0';
      context.fillRect(x - 18, barY, 36 * Math.min(1, ship.rapidTimer / POWERUP.duration), 4);
    }
  }

  function drawSpikes(x, y, radius, points, color, rotation) {
    context.fillStyle = color;
    context.beginPath();
    for (let i = 0; i < points * 2; i += 1) {
      const angle = rotation + (i * Math.PI) / points;
      const r = i % 2 === 0 ? radius : radius * 0.62;
      const px = x + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
  }

  function drawFoe(foe, elapsed) {
    const x = foe.x;
    const y = foe.y;
    if (foe.kind === KIND_WEAVER) {
      drawSpikes(x, y, foe.radius + 6, 6, PALETTE.foeWeaver, elapsed * 1.5 + foe.phase);
      context.fillStyle = '#2a1052';
      context.beginPath();
      context.arc(x, y, foe.radius * 0.62, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#e0aaff';
      context.beginPath();
      context.arc(x, y, 5, 0, Math.PI * 2);
      context.fill();
    } else if (foe.kind === KIND_CHARGER) {
      const telegraph = foe.state === 1;
      const color = telegraph && Math.floor(elapsed * 12) % 2 === 0 ? '#ffffff' : PALETTE.foeCharger;
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(x, y + foe.radius);
      context.lineTo(x + foe.radius * 0.85, y - foe.radius * 0.4);
      context.lineTo(x, y - foe.radius * 0.9);
      context.lineTo(x - foe.radius * 0.85, y - foe.radius * 0.4);
      context.closePath();
      context.fill();
      context.fillStyle = '#3d1300';
      context.beginPath();
      context.arc(x, y, 5, 0, Math.PI * 2);
      context.fill();
    } else if (foe.kind === KIND_BRAMBLE) {
      drawSpikes(x, y, foe.radius + 14, 10, PALETTE.foeBoss, elapsed * 0.8);
      context.fillStyle = '#4d021f';
      context.beginPath();
      context.arc(x, y, foe.radius * 0.78, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#ff8fb8';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(x, y, foe.radius * 0.55, elapsed, elapsed + Math.PI * 1.4);
      context.stroke();
      context.fillStyle = '#ffd23f';
      context.beginPath();
      context.arc(x - 16, y - 8, 6, 0, Math.PI * 2);
      context.arc(x + 16, y - 8, 6, 0, Math.PI * 2);
      context.fill();
    } else {
      drawSpikes(x, y, foe.radius + 5, 8, PALETTE.foeDrifter, elapsed * 0.6 + foe.phase);
      context.fillStyle = '#4d0a14';
      context.beginPath();
      context.arc(x, y, foe.radius * 0.6, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffd6de';
      context.beginPath();
      context.arc(x, y, 4, 0, Math.PI * 2);
      context.fill();
    }
    // Hit points as a small arc over tough foes.
    if (foe.maxHp > 1) {
      const frac = foe.hp / foe.maxHp;
      context.strokeStyle = '#ffffff88';
      context.lineWidth = 4;
      context.beginPath();
      context.arc(x, y, foe.radius + 12, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      context.stroke();
    }
  }

  function drawMote(mote) {
    const x = mote.x;
    const y = mote.y;
    const squish = Math.abs(Math.cos(mote.spin));
    const glow = context.createRadialGradient(x, y, 2, x, y, 26);
    glow.addColorStop(0, '#ffd23f66');
    glow.addColorStop(1, '#ffd23f00');
    context.fillStyle = glow;
    context.fillRect(x - 26, y - 26, 52, 52);
    context.fillStyle = PALETTE.mote;
    context.beginPath();
    context.moveTo(x, y - 12);
    context.lineTo(x + 5 * squish + 2, y - 4);
    context.lineTo(x + 12, y);
    context.lineTo(x + 5 * squish + 2, y + 4);
    context.lineTo(x, y + 12);
    context.lineTo(x - 5 * squish - 2, y + 4);
    context.lineTo(x - 12, y);
    context.lineTo(x - 5 * squish - 2, y - 4);
    context.closePath();
    context.fill();
  }

  function drawPowerup(powerup, elapsed) {
    const x = powerup.x;
    const y = powerup.y + Math.sin(elapsed * 4 + x) * 2;
    const color = powerup.kind === POWER_SPREAD ? PALETTE.powerSpread : powerup.kind === POWER_RAPID ? PALETTE.powerRapid : PALETTE.powerShield;
    const letter = powerup.kind === POWER_SPREAD ? '3' : powerup.kind === POWER_RAPID ? '»' : 'A';
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, 16, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#0b1026';
    context.beginPath();
    context.arc(x, y, 12, 0, Math.PI * 2);
    context.fill();
    text(letter, x, y + 6, 16, color, 'center', 'bold');
  }

  function drawHeart(x, y, size, filled) {
    context.fillStyle = filled ? '#ff5470' : '#ffffff22';
    context.beginPath();
    context.moveTo(x + size / 2, y + size * 0.85);
    context.bezierCurveTo(x - size * 0.1, y + size * 0.4, x + size * 0.1, y - size * 0.15, x + size / 2, y + size * 0.25);
    context.bezierCurveTo(x + size * 0.9, y - size * 0.15, x + size * 1.1, y + size * 0.4, x + size / 2, y + size * 0.85);
    context.closePath();
    context.fill();
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    // Top bar: score left, wave centre, lives right.
    text(scoreLabel(state.score), 24, 16, 30, PALETTE.text, 'left', 'bold');
    text(waveLabel(state.wave), FIELD.width / 2, 16, 30, PALETTE.text, 'center', 'bold');
    const heartsX = FIELD.width - 24 - LIVES * (HEART + HEART_GAP) + HEART_GAP;
    text('LIVES', heartsX - 14, 20, 20, PALETTE.muted, 'right', 'bold');
    for (let life = 0; life < LIVES; life += 1) {
      drawHeart(heartsX + life * (HEART + HEART_GAP), 18, HEART, life < state.lives);
    }
    // Combo meter under the score.
    if (state.combo >= 2) {
      text(comboLabel(state.multiplier), 24, 52, 22, '#ffd23f', 'left', 'bold');
      text(`${state.combo} hits`, 24, 78, 16, PALETTE.muted, 'left');
    }
    // Boss health bar under the wave label.
    if (state.boss && state.boss.active) {
      const barWidth = 420;
      const barX = (FIELD.width - barWidth) / 2;
      const barY = 56;
      const frac = Math.max(0, state.boss.hp / state.boss.maxHp);
      text('BRAMBLE QUEEN', FIELD.width / 2, barY - 4, 16, '#ff8fb8', 'center', 'bold');
      context.fillStyle = '#ffffff22';
      context.fillRect(barX, barY + 20, barWidth, 10);
      context.fillStyle = PALETTE.foeBoss;
      context.fillRect(barX, barY + 20, barWidth * frac, 10);
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 76, 46, PALETTE.text, 'center', 'bold');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.mote, 'center', 'bold');
  }

  const TITLE_LINES = [
    'Pilot the lantern-moth. Blast the thorn-foes, gather sun motes.',
    'Move: WASD / arrows / mouse.  Hold SPACE or click to fire.',
    'Chain kills for a combo up to x5 — a missed bolt resets it.',
    'Catch 3 / » / A capsules: Triple Bloom, Swift Petal, Aegis Leaf.',
    'A Bramble Queen anchors every 5th wave.  P pauses, M mutes.',
    '',
  ];
  const PAUSED_LINES = ['The thorns will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: background, field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    const elapsed = state.elapsed;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawBackground(elapsed);

    // Bullets under the foes, so a hit reads as the bolt reaching the foe.
    for (const bullet of state.bullets) {
      if (!bullet.active) continue;
      context.strokeStyle = PALETTE.bullet;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(bullet.x, bullet.y);
      context.lineTo(bullet.x - bullet.vx * 0.02, bullet.y - bullet.vy * 0.02);
      context.stroke();
      context.fillStyle = '#eafcff';
      context.beginPath();
      context.arc(bullet.x, bullet.y, 3, 0, Math.PI * 2);
      context.fill();
    }
    for (const mote of state.motes) if (mote.active) drawMote(mote);
    for (const powerup of state.powerups) if (powerup.active) drawPowerup(powerup, elapsed);
    for (const foe of state.foes) if (foe.active) drawFoe(foe, elapsed);
    for (const shot of state.foeShots) {
      if (!shot.active) continue;
      context.fillStyle = PALETTE.foeShot;
      context.beginPath();
      context.arc(shot.x, shot.y, shot.radius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffd6e5';
      context.beginPath();
      context.arc(shot.x, shot.y, 3, 0, Math.PI * 2);
      context.fill();
    }
    drawShip(state.ship, elapsed);
    for (const particle of state.particles) {
      if (!particle.active) continue;
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = particle.color;
      context.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
    }
    context.globalAlpha = 1;
    context.textBaseline = 'alphabetic';
    for (const floater of state.floaters) {
      if (!floater.active) continue;
      context.globalAlpha = Math.min(1, floater.life);
      text(floater.text, floater.x, floater.y, 20, floater.color, 'center', 'bold');
    }
    context.globalAlpha = 1;

    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = bestLabel(best);
      drawPanel('NOVA BLOOM', TITLE_LINES, 'Press SPACE or click to start');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = `WAVE ${state.wave}  •  ${state.kills} foes down  •  ${state.motesCaught} motes`;
      OVER_LINES[2] = bestLabel(best);
      drawPanel('GAME OVER', OVER_LINES, 'Press SPACE or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
