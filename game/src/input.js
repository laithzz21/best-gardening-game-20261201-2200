// Keyboard and pointer input. Held keys are read every frame; one-shot presses (start,
// end the day, pause) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. Pointer clicks are queued
// with their field coordinates, so the loop can act on the plot, seed row or button
// under the mouse. The pointer's field position is always available for hover.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_MUTE = 8;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

/** Tool keys 1-3, seed keys 4-7 (in the CROPS order). */
const TOOL_KEYS = { Digit1: 'trowel', Digit2: 'can', Digit3: 'hand' };
const SEED_KEYS = { Digit4: 0, Digit5: 1, Digit6: 2, Digit7: 3 };

export function createInput(canvas, toField) {
  let actions = 0;
  let toolKey = null;
  let seedKey = null;
  const clicks = [];
  const pointer = { x: -100, y: -100, inside: false };

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (TOOL_KEYS[event.code] !== undefined) {
      toolKey = TOOL_KEYS[event.code];
    } else if (SEED_KEYS[event.code] !== undefined) {
      seedKey = SEED_KEYS[event.code];
    } else {
      return;
    }
    event.preventDefault();
  });
  // Space ends the day while playing; the loop reads the same key as confirm on
  // the title and festival screens, so it is queued as both and the screen decides.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' && !event.repeat) actions |= ACTION_END_DAY;
  });

  function track(event) {
    const rect = canvas.getBoundingClientRect();
    const point = toField(event.clientX - rect.left, event.clientY - rect.top);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.inside = true;
    return point;
  }

  canvas.addEventListener('pointermove', track);
  canvas.addEventListener('pointerdown', (event) => {
    const point = track(event);
    clicks.push({ x: point.x, y: point.y });
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.inside = false;
  });

  return {
    pointer,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The tool key pressed since the last call ('trowel' | 'can' | 'hand'), or null. */
    takeToolKey() {
      const taken = toolKey;
      toolKey = null;
      return taken;
    },
    /** The seed index pressed since the last call (0-3), or null. */
    takeSeedKey() {
      const taken = seedKey;
      seedKey = null;
      return taken;
    },
    /** The clicks since the last call, each {x, y} in field coordinates. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
