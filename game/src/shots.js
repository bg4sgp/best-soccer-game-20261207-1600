// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real match forward from a fresh world for a fixed number of steps, with the
// autopilot steering the Foxes too, so the frame is what a real game looks
// like and the same seed always gives the same frame.

import { EVENT_GOAL, EVENT_OVER, PHASE_FULLTIME } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { MATCH_SECONDS, STEP } from './config.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 52;
const END_LIMIT_SECONDS = 900;
const SAMPLE = STEP;
/** The autopilot steers the controlled Fox exactly like the AI does. */
const AUTO = { auto: true };

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) world.step(SAMPLE, AUTO);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / SAMPLE; i += 1) {
      if (world.step(SAMPLE, AUTO) & EVENT_OVER) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    // Play until somebody scores, then freeze on the celebration banner.
    for (let i = 0; i < END_LIMIT_SECONDS / SAMPLE; i += 1) {
      const events = world.step(SAMPLE, AUTO);
      if (events & EVENT_GOAL) break;
      if (events & EVENT_OVER) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: the whole three minutes, to the full-time whistle. Goals freeze the
  // clock while they are celebrated, so run until the phase itself says full
  // time rather than for a fixed number of steps.
  for (let i = 0; i < (MATCH_SECONDS + 300) / SAMPLE; i += 1) {
    if (world.step(SAMPLE, AUTO) & EVENT_OVER) break;
    if (world.state.phase === PHASE_FULLTIME) break;
  }
  return { screen: SCREEN_OVER, best: 0 };
}
