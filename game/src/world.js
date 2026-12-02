// NOVA BLOOM's rules and state, with no drawing and no browser in it: the ship,
// its bolts, the thorn-foes and their shots, sun motes, power-ups, particles,
// waves, the combo multiplier, score, lives and the boss. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react
// (sound, announcements) without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns.

import { BULLET, COMBO, FIELD, FOE, LIVES, MOTE, POOL, POWERUP, SHIP, WAVE } from './config.js';

export const KIND_DRIFTER = 0;
export const KIND_WEAVER = 1;
export const KIND_CHARGER = 2;
export const KIND_BRAMBLE = 3;

export const POWER_SPREAD = 0;
export const POWER_RAPID = 1;
export const POWER_SHIELD = 2;

export const EVENT_HIT = 1;
export const EVENT_MOTE = 2;
export const EVENT_OVER = 4;
export const EVENT_FOE_DOWN = 8;
export const EVENT_POWERUP = 16;
export const EVENT_WAVE_CLEAR = 32;
export const EVENT_BOSS = 64;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const ship = {
    x: FIELD.width / 2, y: SHIP.bottom - 40, radius: SHIP.radius,
    invulnerable: 0, fireTimer: 0, spreadTimer: 0, rapidTimer: 0, shield: false,
  };
  const bullets = [];
  for (let i = 0; i < POOL.bullets; i += 1) bullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0 });
  const foes = [];
  for (let i = 0; i < POOL.foes; i += 1) {
    foes.push({
      active: false, kind: KIND_DRIFTER, x: 0, y: 0, vx: 0, vy: 0, hp: 1, maxHp: 1,
      radius: 18, points: 50, speed: 120, phase: 0, age: 0, baseX: 0, shootTimer: 0, state: 0, stateTimer: 0,
    });
  }
  const foeShots = [];
  for (let i = 0; i < POOL.foeShots; i += 1) foeShots.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, radius: 7 });
  const motes = [];
  for (let i = 0; i < POOL.motes; i += 1) motes.push({ active: false, x: 0, y: 0, spin: 0 });
  const powerups = [];
  for (let i = 0; i < POOL.powerups; i += 1) powerups.push({ active: false, x: 0, y: 0, kind: POWER_SPREAD });
  const particles = [];
  for (let i = 0; i < POOL.particles; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, color: '#ffffff', size: 3 });
  }
  const floaters = [];
  for (let i = 0; i < POOL.floaters; i += 1) floaters.push({ active: false, x: 0, y: 0, text: '', life: 0, color: '#ffffff' });

  const state = {
    ship, bullets, foes, foeShots, motes, powerups, particles, floaters,
    score: 0, lives: LIVES, wave: 1, combo: 0, multiplier: 1, kills: 0,
    elapsed: 0, spawnTimer: 0.6, toSpawn: 0, waveState: 'fight', clearTimer: 0,
    boss: null, shake: 0, motesCaught: 0,
  };

  function free(list) {
    for (let i = 0; i < list.length; i += 1) if (!list[i].active) return list[i];
    return null;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const p = free(particles);
      if (!p) return;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.3 + random() * 0.7);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v;
      p.maxLife = 0.35 + random() * 0.4;
      p.life = p.maxLife;
      p.color = color;
      p.size = 2 + random() * 4;
    }
  }

  function floatText(x, y, text, color) {
    const f = free(floaters);
    if (!f) return;
    f.active = true;
    f.x = x;
    f.y = y;
    f.text = text;
    f.life = 1.1;
    f.color = color;
  }

  function waveQuota(wave) {
    return WAVE.baseCount + WAVE.perWave * (wave - 1);
  }

  function waveInterval(wave) {
    return Math.max(WAVE.minInterval, WAVE.interval * WAVE.intervalScale ** (wave - 1));
  }

  function foeSpeed(kind, wave) {
    const base = FOE[kind === KIND_DRIFTER ? 'drifter' : kind === KIND_WEAVER ? 'weaver' : kind === KIND_CHARGER ? 'charger' : 'bramble'].speed;
    return base + WAVE.speedPerWave * (wave - 1);
  }

  function spawnFoe(kind) {
    const foe = free(foes);
    if (!foe) return null;
    const key = kind === KIND_DRIFTER ? 'drifter' : kind === KIND_WEAVER ? 'weaver' : kind === KIND_CHARGER ? 'charger' : 'bramble';
    const def = FOE[key];
    foe.active = true;
    foe.kind = kind;
    foe.maxHp = kind === KIND_BRAMBLE ? def.hp + state.wave * 4 : def.hp;
    foe.hp = foe.maxHp;
    foe.radius = def.radius;
    foe.points = def.points;
    foe.speed = foeSpeed(kind, state.wave);
    foe.age = 0;
    foe.phase = random() * Math.PI * 2;
    foe.state = 0;
    foe.stateTimer = 0;
    foe.shootTimer = 1.2 + random() * 1.2;
    if (kind === KIND_BRAMBLE) {
      foe.x = FIELD.width / 2;
      foe.y = -foe.radius;
      foe.baseX = FIELD.width / 2;
      foe.vx = 0;
      foe.vy = foe.speed;
    } else {
      foe.x = 40 + random() * (FIELD.width - 80);
      foe.baseX = foe.x;
      foe.y = -foe.radius - random() * 40;
      foe.vx = (random() - 0.5) * 40;
      foe.vy = foe.speed;
    }
    return foe;
  }

  function spawnFoeShot(x, y, vx, vy) {
    const shot = free(foeShots);
    if (!shot) return;
    shot.active = true;
    shot.x = x;
    shot.y = y;
    shot.vx = vx;
    shot.vy = vy;
  }

  function aimShot(foe, speed) {
    const dx = ship.x - foe.x;
    const dy = ship.y - foe.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    spawnFoeShot(foe.x, foe.y + foe.radius * 0.5, (dx / len) * speed, (dy / len) * speed);
  }

  function dropLoot(x, y) {
    const roll = random();
    if (roll < POWERUP.dropChance) {
      const p = free(powerups);
      if (p) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.kind = Math.floor(random() * 3);
      }
      return;
    }
    if (roll < POWERUP.dropChance + MOTE.dropChance) {
      const m = free(motes);
      if (m) {
        m.active = true;
        m.x = x;
        m.y = y;
        m.spin = random() * Math.PI * 2;
      }
    }
  }

  function recomputeMultiplier() {
    state.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / COMBO.step));
  }

  function killFoe(foe) {
    foe.active = false;
    if (foe.kind === KIND_BRAMBLE) state.boss = null;
    state.kills += 1;
    state.combo += 1;
    recomputeMultiplier();
    const gained = foe.points * state.multiplier;
    state.score += gained;
    burst(foe.x, foe.y, foe.kind === KIND_BRAMBLE ? '#ff2e88' : '#ffd23f', foe.kind === KIND_BRAMBLE ? 42 : 14, foe.kind === KIND_BRAMBLE ? 320 : 200);
    floatText(foe.x, foe.y, `+${gained}`, '#ffd23f');
    if (foe.kind === KIND_BRAMBLE) state.shake = Math.max(state.shake, 12);
    dropLoot(foe.x, foe.y);
  }

  function fireBullet(x, y, vx, vy) {
    const b = free(bullets);
    if (!b) return;
    b.active = true;
    b.x = x;
    b.y = y;
    b.vx = vx;
    b.vy = vy;
  }

  function shipFire() {
    const interval = ship.rapidTimer > 0 ? SHIP.rapidInterval : SHIP.fireInterval;
    if (ship.fireTimer > 0) return false;
    ship.fireTimer = interval;
    if (ship.spreadTimer > 0) {
      fireBullet(ship.x, ship.y - 18, 0, -BULLET.speed);
      fireBullet(ship.x - 10, ship.y - 12, -160, -BULLET.speed * 0.94);
      fireBullet(ship.x + 10, ship.y - 12, 160, -BULLET.speed * 0.94);
    } else {
      fireBullet(ship.x, ship.y - 18, 0, -BULLET.speed);
    }
    return true;
  }

  function startWave(wave) {
    state.wave = wave;
    state.toSpawn = waveQuota(wave);
    state.waveState = 'fight';
    state.spawnTimer = 0.4;
    if (wave % WAVE.bossEvery === 0) {
      const boss = spawnFoe(KIND_BRAMBLE);
      if (boss) {
        state.boss = boss;
        state.toSpawn -= 1;
      }
    }
  }

  function reset() {
    ship.x = FIELD.width / 2;
    ship.y = SHIP.bottom - 40;
    ship.invulnerable = 0;
    ship.fireTimer = 0;
    ship.spreadTimer = 0;
    ship.rapidTimer = 0;
    ship.shield = false;
    for (const list of [bullets, foes, foeShots, motes, powerups, particles, floaters]) {
      for (const item of list) item.active = false;
    }
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 0;
    state.multiplier = 1;
    state.kills = 0;
    state.elapsed = 0;
    state.spawnTimer = 0.6;
    state.toSpawn = 0;
    state.waveState = 'fight';
    state.clearTimer = 0;
    state.boss = null;
    state.shake = 0;
    state.motesCaught = 0;
    startWave(1);
  }

  /** Stage the boss scene for a screenshot: wave 5, boss mid-fight, score already up. */
  function stageBoss() {
    reset();
    state.score = 2450;
    state.combo = 12;
    recomputeMultiplier();
    state.lives = 2;
    state.wave = 5;
    state.toSpawn = 4;
    state.waveState = 'fight';
    const boss = spawnFoe(KIND_BRAMBLE);
    if (boss) {
      boss.y = 150;
      state.boss = boss;
    }
    spawnFoe(KIND_WEAVER);
    spawnFoe(KIND_DRIFTER);
  }

  function damageShip(events) {
    if (ship.shield) {
      ship.shield = false;
      ship.invulnerable = 1;
      burst(ship.x, ship.y, '#f72585', 18, 240);
      floatText(ship.x, ship.y - 30, 'SHIELD!', '#f72585');
      return events;
    }
    if (ship.invulnerable > 0) return events;
    state.lives -= 1;
    state.combo = 0;
    recomputeMultiplier();
    ship.invulnerable = SHIP.invulnerable;
    ship.spreadTimer = 0;
    ship.rapidTimer = 0;
    state.shake = 12;
    burst(ship.x, ship.y, '#7df9ff', 26, 300);
    events |= EVENT_HIT;
    if (state.lives <= 0) events |= EVENT_OVER;
    return events;
  }

  /**
   * One fixed step. `steer` is {dx, dy, firing}. With `harmless` set (the title
   * screen's backdrop) foes drift but nothing collides and nothing scores.
   */
  function step(dt, steer, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);

    // --- ship ---
    const speed = SHIP.speed * (steer.dy !== 0 && steer.dx !== 0 ? 0.7071 : 1);
    ship.x = Math.min(FIELD.width - ship.radius, Math.max(ship.radius, ship.x + steer.dx * speed * dt));
    ship.y = Math.min(SHIP.bottom, Math.max(SHIP.top, ship.y + steer.dy * speed * dt));
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);
    if (ship.fireTimer > 0) ship.fireTimer -= dt;
    if (ship.spreadTimer > 0) ship.spreadTimer -= dt;
    if (ship.rapidTimer > 0) ship.rapidTimer -= dt;
    if (!harmless && steer.firing) shipFire();

    // --- wave flow ---
    if (!harmless) {
      if (state.waveState === 'fight') {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0 && state.toSpawn > 0) {
          const wave = state.wave;
          let kind = KIND_DRIFTER;
          const roll = random();
          if (wave >= 2 && roll < 0.18) kind = KIND_CHARGER;
          else if (roll < 0.55) kind = KIND_WEAVER;
          spawnFoe(kind);
          state.toSpawn -= 1;
          state.spawnTimer += waveInterval(wave);
        }
        let foesLeft = state.toSpawn;
        for (const foe of foes) if (foe.active) foesLeft += 1;
        if (foesLeft === 0) {
          state.waveState = 'clear';
          state.clearTimer = WAVE.clearPause;
          const bonus = WAVE.clearBonus * state.wave;
          state.score += bonus;
          floatText(FIELD.width / 2, FIELD.height / 2 - 40, `WAVE ${state.wave} CLEAR  +${bonus}`, '#7CFC98');
          events |= EVENT_WAVE_CLEAR;
        }
      } else {
        state.clearTimer -= dt;
        if (state.clearTimer <= 0) {
          startWave(state.wave + 1);
          if (state.boss) events |= EVENT_BOSS;
        }
      }
    } else if (state.toSpawn > 0) {
      // Title backdrop: keep a gentle drift of foes falling with no spawning pressure.
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnFoe(random() < 0.5 ? KIND_DRIFTER : KIND_WEAVER);
        state.spawnTimer += 1.1;
      }
    }

    // --- bullets ---
    for (const b of bullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -24 || b.x < -24 || b.x > FIELD.width + 24) {
        b.active = false;
        if (!harmless && BULLET.missBreaksCombo && state.combo > 0) {
          state.combo = 0;
          recomputeMultiplier();
        }
      }
    }

    // --- foes ---
    for (const foe of foes) {
      if (!foe.active) continue;
      foe.age += dt;
      if (foe.kind === KIND_DRIFTER) {
        foe.y += foe.vy * dt;
        foe.x += foe.vx * dt;
      } else if (foe.kind === KIND_WEAVER) {
        foe.y += foe.vy * 0.85 * dt;
        foe.x = foe.baseX + Math.sin(foe.age * 2.4 + foe.phase) * 95;
      } else if (foe.kind === KIND_CHARGER) {
        if (foe.state === 0) {
          foe.y += foe.vy * dt;
          if (foe.y > 190) {
            foe.state = 1;
            foe.stateTimer = 0.7;
          }
        } else if (foe.state === 1) {
          foe.stateTimer -= dt;
          foe.y += 12 * dt;
          if (foe.stateTimer <= 0) {
            foe.state = 2;
            const dx = ship.x - foe.x;
            const dy = ship.y - foe.y;
            const len = Math.sqrt(dx * dx + dy * dy) || 1;
            foe.vx = (dx / len) * 430;
            foe.vy = (dy / len) * 430;
          }
        } else {
          foe.x += foe.vx * dt;
          foe.y += foe.vy * dt;
        }
      } else {
        // Bramble boss: sink to its station, strafe, and fire aimed spreads.
        if (foe.y < 140) {
          foe.y += foe.vy * dt;
        } else {
          foe.x = foe.baseX + Math.sin(foe.age * 0.9) * 320;
          foe.shootTimer -= dt;
          if (foe.shootTimer <= 0 && !harmless) {
            foe.shootTimer = 1.5;
            aimShot(foe, 260);
            const dx = ship.x - foe.x;
            const dy = ship.y - foe.y;
            const len = Math.sqrt(dx * dx + dy * dy) || 1;
            const px = -dy / len;
            const py = dx / len;
            spawnFoeShot(foe.x + px * 30, foe.y + foe.radius * 0.5 + py * 30, (dx / len) * 240 + px * 90, (dy / len) * 240 + py * 90);
            spawnFoeShot(foe.x - px * 30, foe.y + foe.radius * 0.5 - py * 30, (dx / len) * 240 - px * 90, (dy / len) * 240 - py * 90);
          }
        }
      }
      if (foe.y > FIELD.height + 80 || foe.x < -120 || foe.x > FIELD.width + 120) {
        if (foe.kind === KIND_BRAMBLE) {
          foe.y = Math.min(foe.y, 140);
          foe.x = Math.min(Math.max(foe.x, 80), FIELD.width - 80);
        } else {
          foe.active = false;
        }
        continue;
      }
      // Bullets vs foe.
      for (const b of bullets) {
        if (!b.active) continue;
        const rr = foe.radius + BULLET.radius;
        if (dist2(b.x, b.y, foe.x, foe.y) < rr * rr) {
          b.active = false;
          foe.hp -= 1;
          burst(b.x, b.y, '#8ef6ff', 4, 140);
          if (foe.hp <= 0) {
            killFoe(foe);
            events |= EVENT_FOE_DOWN;
          }
          break;
        }
      }
      if (!foe.active) continue;
      // Foe vs ship.
      if (!harmless) {
        const rr = foe.radius + ship.radius - 4;
        if (dist2(foe.x, foe.y, ship.x, ship.y) < rr * rr) {
          foe.active = false;
          if (foe.kind === KIND_BRAMBLE) state.boss = null;
          burst(foe.x, foe.y, '#ff5470', 12, 200);
          events = damageShip(events);
          if (events & EVENT_OVER) return events;
        }
      }
    }

    // --- foe shots ---
    for (const shot of foeShots) {
      if (!shot.active) continue;
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      if (shot.y > FIELD.height + 20 || shot.y < -20 || shot.x < -20 || shot.x > FIELD.width + 20) {
        shot.active = false;
        continue;
      }
      if (!harmless) {
        const rr = shot.radius + ship.radius - 4;
        if (dist2(shot.x, shot.y, ship.x, ship.y) < rr * rr) {
          shot.active = false;
          events = damageShip(events);
          if (events & EVENT_OVER) return events;
        }
      }
    }

    // --- motes ---
    for (const mote of motes) {
      if (!mote.active) continue;
      mote.y += MOTE.speed * dt;
      mote.spin += dt * 6;
      if (mote.y > FIELD.height + 20) {
        mote.active = false;
        continue;
      }
      if (!harmless) {
        const rr = MOTE.radius + ship.radius;
        if (dist2(mote.x, mote.y, ship.x, ship.y) < rr * rr) {
          mote.active = false;
          state.motesCaught += 1;
          const gained = MOTE.points * state.multiplier;
          state.score += gained;
          floatText(mote.x, mote.y, `+${gained}`, '#ffd23f');
          events |= EVENT_MOTE;
        }
      }
    }

    // --- power-ups ---
    for (const p of powerups) {
      if (!p.active) continue;
      p.y += POWERUP.speed * dt;
      if (p.y > FIELD.height + 20) {
        p.active = false;
        continue;
      }
      if (!harmless) {
        const rr = POWERUP.radius + ship.radius;
        if (dist2(p.x, p.y, ship.x, ship.y) < rr * rr) {
          p.active = false;
          if (p.kind === POWER_SPREAD) {
            ship.spreadTimer = POWERUP.duration;
            floatText(p.x, p.y, 'TRIPLE BLOOM!', '#7CFC98');
          } else if (p.kind === POWER_RAPID) {
            ship.rapidTimer = POWERUP.duration;
            floatText(p.x, p.y, 'SWIFT PETAL!', '#4cc9f0');
          } else {
            ship.shield = true;
            floatText(p.x, p.y, 'AEGIS LEAF!', '#f72585');
          }
          events |= EVENT_POWERUP;
        }
      }
    }

    // --- particles & floaters ---
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
      p.vy *= 0.985;
    }
    for (const f of floaters) {
      if (!f.active) continue;
      f.life -= dt;
      f.y -= 34 * dt;
      if (f.life <= 0) f.active = false;
    }

    // Thruster sparkle while the ship flies.
    if (!harmless && random() < 0.5) {
      const p = free(particles);
      if (p) {
        p.active = true;
        p.x = ship.x + (random() - 0.5) * 8;
        p.y = ship.y + 18;
        p.vx = (random() - 0.5) * 30;
        p.vy = 90 + random() * 60;
        p.maxLife = 0.3;
        p.life = 0.3;
        p.color = '#7df9ff';
        p.size = 2 + random() * 2;
      }
    }

    return events;
  }

  reset();
  return { state, reset, step, stageBoss };
}
