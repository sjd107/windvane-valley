// Keyboard and mouse input controller with both drag-look and optional pointer lock.

export class InputController {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.jumpQueued = false;
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.handlers = {
      onToggleSkiff: null,
      onToggleMap: null,
      onReset: null,
      onEscape: null,
    };

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        if (e.code === 'Space') this.jumpQueued = true;
        if (e.code === 'KeyF') this.handlers.onToggleSkiff?.();
        if (e.code === 'KeyM') this.handlers.onToggleMap?.();
        if (e.code === 'KeyR') this.handlers.onReset?.();
        if (e.code === 'Escape') this.handlers.onEscape?.();
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.dragging = false;
    });

    canvas.addEventListener('mousedown', (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });

    window.addEventListener('mouseup', () => {
      this.dragging = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === canvas) {
        this.mouseDX += e.movementX;
        this.mouseDY += e.movementY;
      } else if (this.dragging) {
        this.mouseDX += e.clientX - this.lastX;
        this.mouseDY += e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      }
    });
  }

  isDown(code) {
    return this.keys.has(code);
  }

  consumeJump() {
    const q = this.jumpQueued;
    this.jumpQueued = false;
    return q;
  }

  consumeMouseDX() {
    const d = this.mouseDX;
    this.mouseDX = 0;
    return d;
  }

  consumeMouseDY() {
    const d = this.mouseDY;
    this.mouseDY = 0;
    return d;
  }
}
