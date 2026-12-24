// Keyboard, mouse and touch input. Touch gets a floating joystick on the
// left half of the screen and action buttons drawn by the renderer.

export const input = {
  keys: new Set(),
  pressed: new Set(),
  mouse: { x: 0, y: 0, down: false, clicked: false },
  joy: { active: false, id: -1, ox: 0, oy: 0, dx: 0, dy: 0 },
  touchButtons: new Set(),
};

export function attachInput(canvas) {
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (!input.keys.has(k)) input.pressed.add(k);
    input.keys.add(k);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => { input.keys.clear(); input.joy.active = false; });

  canvas.addEventListener('mousemove', (e) => { input.mouse.x = e.clientX; input.mouse.y = e.clientY; });
  canvas.addEventListener('mousedown', (e) => {
    input.mouse.x = e.clientX; input.mouse.y = e.clientY;
    input.mouse.down = true; input.mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });

  canvas.addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) {
      if (t.clientX < window.innerWidth * 0.45 && !input.joy.active) {
        input.joy = { active: true, id: t.identifier, ox: t.clientX, oy: t.clientY, dx: 0, dy: 0 };
      } else {
        input.touchButtons.add(t.identifier);
        input.mouse.x = t.clientX; input.mouse.y = t.clientY; input.mouse.clicked = true;
      }
    }
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (input.joy.active && t.identifier === input.joy.id) {
        let dx = t.clientX - input.joy.ox, dy = t.clientY - input.joy.oy;
        const len = Math.hypot(dx, dy);
        if (len > 56) { dx = dx / len * 56; dy = dy / len * 56; }
        input.joy.dx = dx / 56; input.joy.dy = dy / 56;
      }
    }
    e.preventDefault();
  }, { passive: false });
  const endTouch = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === input.joy.id) input.joy.active = false;
      input.touchButtons.delete(t.identifier);
    }
  };
  canvas.addEventListener('touchend', endTouch);
  canvas.addEventListener('touchcancel', endTouch);
}

export function moveVector() {
  let x = 0, y = 0;
  if (input.keys.has('a') || input.keys.has('arrowleft')) x -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) x += 1;
  if (input.keys.has('w') || input.keys.has('arrowup')) y -= 1;
  if (input.keys.has('s') || input.keys.has('arrowdown')) y += 1;
  if (input.joy.active && (Math.abs(input.joy.dx) > 0.14 || Math.abs(input.joy.dy) > 0.14)) {
    x = input.joy.dx; y = input.joy.dy;
  }
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  return { x, y, moving: len > 0.05 };
}

export function wasPressed(k) { return input.pressed.has(k); }
export function endFrame() { input.pressed.clear(); input.mouse.clicked = false; }
