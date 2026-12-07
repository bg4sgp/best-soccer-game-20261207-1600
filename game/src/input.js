// Keyboard and mouse input. Movement keys give a direction vector; Space
// shoots, X or a mouse click passes toward the click, P pauses, and Space or
// Enter or a click confirms on the title and full-time screens.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOOT = 4;
export const ACTION_PASS = 8;

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

export function createInput(canvas) {
  const down = new Set();
  let queued = 0;
  let click = null;

  function press(code) {
    if (code === 'Space' || code === 'Enter') queued |= ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') queued |= ACTION_PAUSE;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    down.add(event.code);
    press(event.code);
    if (event.code === 'Space') {
      queued |= ACTION_SHOOT;
      event.preventDefault();
    }
    if (event.code === 'KeyX') queued |= ACTION_PASS;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => down.delete(event.code));
  window.addEventListener('blur', () => down.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
    queued |= ACTION_CONFIRM | ACTION_PASS;
  });

  return {
    /** Normalised movement direction from the keys held down. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of down) {
        const move = MOVE_KEYS[code];
        if (move) {
          x += move[0];
          y += move[1];
        }
      }
      const len = Math.hypot(x, y);
      return len === 0 ? { x: 0, y: 0 } : { x: x / len, y: y / len };
    },
    /** One-shot actions since the last call (confirm, pause, shoot, pass). */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    /** The last click point in logical pitch coordinates, or null. */
    takeClick() {
      const point = click;
      click = null;
      return point;
    },
  };
}
