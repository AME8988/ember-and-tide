// input.js — mouse + keyboard, converted into the 1280x720 logical stage.

import { W, H } from './render.js';

export function attachInput(canvas, handlers) {
  const toStage = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
    };
  };
  canvas.addEventListener('mousemove', (e) => handlers.onMove?.(toStage(e)));
  canvas.addEventListener('click', (e) => handlers.onClick?.(toStage(e)));
  canvas.addEventListener('touchstart', (e) => {
    const touch = e.touches[0];
    if (touch) handlers.onClick?.(toStage(touch));
    e.preventDefault();
  }, { passive: false });
  window.addEventListener('keydown', (e) => handlers.onKey?.(e.key));
}
