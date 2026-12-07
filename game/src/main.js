// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GOAL, EVENT_KICK, EVENT_OVER, EVENT_POST } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, createInput } from './input.js';
import { playGoal, playKick, playPost, playWhistle, unlockSound } from './sound.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    unlockSound();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    playWhistle(false);
    announce(`Kick off. ${world.state.scoreHome} ${world.state.scoreAway}. Foxes against Herons.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    playWhistle(true);
    const foxes = world.state.scoreHome;
    const herons = world.state.scoreAway;
    const goalDiff = foxes - herons;
    if (goalDiff > best) {
      best = goalDiff;
      saveBest(best);
    }
    announce(
      `Full time. Foxes ${foxes}, Herons ${herons}. ` +
        (foxes > herons ? 'Foxes win.' : herons > foxes ? 'Herons win.' : 'A draw.'),
    );
  }

  function handleEvents(events) {
    if (events & EVENT_KICK) playKick(false);
    if (events & EVENT_POST) playPost();
    if (events & EVENT_GOAL) {
      playGoal();
      const s = world.state;
      announce(`Goal! ${s.goalTeam === 0 ? 'Foxes' : 'Herons'} score. ${s.scoreHome} ${s.scoreAway}.`);
    }
    if (events & EVENT_OVER) endGame();
  }

  function handleActions(actions) {
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step(actions) {
    if (screen !== SCREEN_PLAY) return;
    const click = input.takeClick();
    const control = {
      move: input.direction(),
      shoot: Boolean(actions & ACTION_SHOOT),
      pass: null,
      auto: false,
    };
    if (actions & ACTION_PASS && click) {
      control.pass = click;
    }
    handleEvents(world.step(STEP, control));
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // Read the one-shot actions once per frame: the screen handler takes the
    // confirm and pause, and the first simulation step takes the shoot and
    // pass, so a Space to shoot is never eaten by the screen handler.
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(first ? actions : 0);
        first = false;
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_TITLE) {
      // The title screen idles over a quiet kickoff formation.
      while (accumulator >= STEP) {
        world.step(STEP, { auto: true });
        accumulator -= STEP;
        if (world.state.phase !== 'kickoff') break;
      }
      accumulator = 0;
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the Herons score unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunset Meadow Cup. Foxes against Herons. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
