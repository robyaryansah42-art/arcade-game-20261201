// The screenshot scenes behind ?shot=play|boss|end|title. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot, so the frame is what a short game really looks like and
// the same seed always gives the same frame. The play pilot dodges and aims;
// the end pilot is careless, so it is caught out once the thorns speed up.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 5;
const PLAY_SECONDS = 24;
const BOSS_SECONDS = 9;
const END_LIMIT_SECONDS = 600;

/** Steer toward the nearest foe's x while keeping clear of foe shots and foes. */
function autopilot(state, careless) {
  const ship = state.ship;
  let dangerX = 0;
  let danger = 0;
  for (const shot of state.foeShots) {
    if (!shot.active) continue;
    const dy = shot.y - ship.y;
    if (dy < -160 || dy > 40) continue;
    const dx = shot.x - ship.x;
    if (Math.abs(dx) < 70) {
      danger += 1;
      dangerX += dx > 0 ? -1 : 1;
    }
  }
  for (const foe of state.foes) {
    if (!foe.active) continue;
    const dy = foe.y - ship.y;
    if (dy < -260 || dy > 10) continue;
    const dx = foe.x - ship.x;
    if (Math.abs(dx) < 90) {
      danger += 1;
      dangerX += dx > 0 ? -1 : 1;
    }
  }
  if (careless) {
    // A hurried player: chases foes and fires, but never dodges — so the
    // thorns catch it while it still downs a few.
    let foe = null;
    for (const item of state.foes) {
      if (item.active && (foe === null || item.y > foe.y)) foe = item;
    }
    if (foe) {
      return { dx: foe.x > ship.x + 10 ? 0.6 : foe.x < ship.x - 10 ? -0.6 : 0, dy: 0, firing: true };
    }
    return { dx: 0.2, dy: 0, firing: true };
  }
  if (danger > 0) {
    const dir = dangerX >= 0 ? 1 : -1;
    return { dx: dir, dy: 0, firing: true };
  }
  let foe = null;
  for (const item of state.foes) {
    if (item.active && (foe === null || item.y > foe.y)) foe = item;
  }
  if (foe === null) return { dx: 0, dy: 0, firing: false };
  const dx = foe.x - ship.x;
  const dy = 580 - ship.y;
  return {
    dx: dx > 24 ? 1 : dx < -24 ? -1 : 0,
    dy: dy > 12 ? 1 : dy < -12 ? -1 : 0,
    firing: true,
  };
}

/** Advance the world one fixed step with the autopilot steering; true when the game ends. */
function pilotStep(world, careless) {
  const steer = autopilot(world.state, careless);
  const events = world.step(STEP, steer, false);
  return events;
}

/**
 * Set `world` to the named scene (title, play, boss or end; any other name is
 * title) and return the screen to draw over it and the best score to show.
 * `seconds` overrides the play/boss scene's length (for staging a busier frame).
 */
export function stageShot(name, world, seconds = 0) {
  if (name === 'boss') {
    world.stageBoss();
    const run = seconds > 0 ? seconds : BOSS_SECONDS;
    for (let i = 0; i < run / STEP; i += 1) pilotStep(world, false);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'play') {
    world.reset();
    const run = seconds > 0 ? seconds : PLAY_SECONDS;
    for (let i = 0; i < run / STEP; i += 1) {
      if (world.state.lives === 0) break;
      pilotStep(world, false);
    }
    return { screen: world.state.lives === 0 ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    world.reset();
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      if (world.state.lives === 0) break;
      pilotStep(world, true);
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  world.reset();
  for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) world.step(STEP, { dx: 0, dy: 0, firing: false }, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
