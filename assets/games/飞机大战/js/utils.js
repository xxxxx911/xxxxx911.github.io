/* ===== utils.js =====
 * 工具函数、输入管理、对象池、空间分区
 * 挂载到全局 Game 命名空间
 */
(function (global) {
  'use strict';
  const Game = global.Game = global.Game || {};

  /* ---------- 数学工具 ---------- */
  const TAU = Math.PI * 2;
  const math = {
    TAU,
    rand(a, b) { return a + Math.random() * (b - a); },
    randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },
    pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; },
    clamp(v, a, b) { return v < a ? a : (v > b ? b : v); },
    lerp(a, b, t) { return a + (b - a) * t; },
    dist(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); },
    dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; },
    angle(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); },
    angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); },
    normalize(a) { a %= TAU; if (a < 0) a += TAU; return a; },
    angleDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; },
    approach(cur, target, delta) { if (cur < target) return Math.min(cur + delta, target); return Math.max(cur - delta, target); },
    chance(p) { return Math.random() < p; },
    rotateX(px, py, ang) { return px * Math.cos(ang) - py * Math.sin(ang); },
    rotateY(px, py, ang) { return px * Math.sin(ang) + py * Math.cos(ang); },
  };

  /* ---------- 输入管理（键鼠 + 触屏统一） ---------- */
  const Input = {
    keys: {},
    pressed: {},
    pointer: { x: 0, y: 0, down: false, downTime: 0, lastTap: 0 },
    _canvas: null,
    // 动作→键码映射（支持自定义按键）
    bindings: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', morph: 'ShiftLeft', charge: 'KeyX', bomb: 'Space', pause: 'Escape' },
    setBindings(b) { this.bindings = Object.assign({}, this.bindings, b); },
    init(canvas) {
      this._canvas = canvas;
      window.addEventListener('keydown', (e) => {
        if (!this.keys[e.code]) this.pressed[e.code] = true;
        this.keys[e.code] = true;
        // 阻止方向键和绑定的移动/炸弹键滚动页面
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      });
      window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });

      const updatePos = (clientX, clientY) => {
        const r = canvas.getBoundingClientRect();
        const sx = canvas.width / r.width, sy = canvas.height / r.height;
        this.pointer.x = (clientX - r.left) * sx;
        this.pointer.y = (clientY - r.top) * sy;
      };
      canvas.addEventListener('mousedown', (e) => {
        if (e.button === 2) { const m = this.bindings.morph; this.pressed[m] = true; this.keys[m] = true; }
        else { this.pointer.down = true; this.pointer.downTime = performance.now(); }
        updatePos(e.clientX, e.clientY);
      });
      window.addEventListener('mousemove', (e) => updatePos(e.clientX, e.clientY));
      window.addEventListener('mouseup', (e) => {
        if (e.button === 2) { this.keys[this.bindings.morph] = false; }
        else { this.pointer.down = false; }
      });
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      // 触屏
      canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        const t = e.touches[0];
        updatePos(t.clientX, t.clientY);
        this.pointer.down = true; this.pointer.downTime = performance.now();
        // 双击检测 -> 炸弹
        const now = performance.now();
        if (now - this.pointer.lastTap < 280) { this.pressed[this.bindings.bomb] = true; }
        this.pointer.lastTap = now;
      }, { passive: false });
      canvas.addEventListener('touchmove', (e) => {
        e.preventDefault();
        const t = e.touches[0];
        updatePos(t.clientX, t.clientY);
      }, { passive: false });
      canvas.addEventListener('touchend', (e) => {
        e.preventDefault();
        this.pointer.down = false;
      }, { passive: false });
    },
    isDown(code) { return !!this.keys[code]; },
    isPressed(code) { return !!this.pressed[code]; },
    consumePressed(code) { const p = this.pressed[code]; this.pressed[code] = false; return p; },
    /* 动作式查询（使用 bindings 映射） */
    actionDown(action) { const c = this.bindings[action]; return c ? !!this.keys[c] : false; },
    consumeAction(action) { const c = this.bindings[action]; if (!c) return false; return this.consumePressed(c); },
    clearFrame() { this.pressed = {}; },
    anyMove() {
      return this.actionDown('up') || this.actionDown('down') || this.actionDown('left') || this.actionDown('right')
        || this.keys['KeyW'] || this.keys['KeyS'] || this.keys['KeyA'] || this.keys['KeyD'];
    }
  };

  /* ---------- 对象池 ---------- */
  class ObjectPool {
    constructor(factory, resetFn) {
      this.factory = factory;
      this.resetFn = resetFn;
      this.free = [];
      this.active = [];
    }
    obtain() {
      const obj = this.free.pop() || this.factory();
      this.active.push(obj);
      return obj;
    }
    release(obj) {
      const i = this.active.indexOf(obj);
      if (i >= 0) {
        this.active.splice(i, 1);
        if (this.resetFn) this.resetFn(obj);
        this.free.push(obj);
      }
    }
    releaseAll() {
      while (this.active.length) {
        const obj = this.active.pop();
        if (this.resetFn) this.resetFn(obj);
        this.free.push(obj);
      }
    }
    forEach(fn) {
      for (let i = this.active.length - 1; i >= 0; i--) fn(this.active[i], i);
    }
  }

  /* ---------- 空间网格哈希（碰撞加速） ---------- */
  class GridHash {
    constructor(cellSize) { this.cellSize = cellSize; this.cells = new Map(); }
    clear() { this.cells.clear(); }
    _key(cx, cy) { return cx + ',' + cy; }
    insert(obj) {
      const cs = this.cellSize;
      const cx = Math.floor(obj.x / cs), cy = Math.floor(obj.y / cs);
      const k = this._key(cx, cy);
      let arr = this.cells.get(k);
      if (!arr) { arr = []; this.cells.set(k, arr); }
      arr.push(obj);
    }
    // 查询某个圆附近的所有对象，调用 cb(obj)
    queryRadius(x, y, r, cb) {
      const cs = this.cellSize;
      const minx = Math.floor((x - r) / cs), maxx = Math.floor((x + r) / cs);
      const miny = Math.floor((y - r) / cs), maxy = Math.floor((y + r) / cs);
      for (let cx = minx; cx <= maxx; cx++) {
        for (let cy = miny; cy <= maxy; cy++) {
          const arr = this.cells.get(this._key(cx, cy));
          if (arr) for (let i = 0; i < arr.length; i++) cb(arr[i]);
        }
      }
    }
  }

  /* ---------- 屏幕震动 ---------- */
  const Shake = {
    mag: 0, x: 0, y: 0,
    add(m) { this.mag = Math.min(this.mag + m, 24); },
    update() {
      if (this.mag > 0.1) {
        this.x = math.rand(-this.mag, this.mag);
        this.y = math.rand(-this.mag, this.mag);
        this.mag *= 0.88;
      } else { this.x = 0; this.y = 0; this.mag = 0; }
    },
    reset() { this.mag = 0; this.x = 0; this.y = 0; }
  };

  /* ---------- 存档（v2：难度独立进度 + 皮肤 + 背景 + 按键绑定） ---------- */
  const Storage = {
    KEY: 'neon_striker_save_v2',
    load() {
      let data = null;
      try { data = JSON.parse(localStorage.getItem(this.KEY)); }
      catch (e) { data = null; }
      if (!data) {
        // 尝试迁移旧 v1 存档
        try {
          const old = JSON.parse(localStorage.getItem('neon_striker_save_v1'));
          if (old) data = this.migrate(old);
        } catch (e) {}
      }
      if (!data) return this.default();
      return this.migrate(data);
    },
    save(data) { try { localStorage.setItem(this.KEY, JSON.stringify(data)); } catch (e) {} },
    migrate(data) {
      const def = this.default();
      // 旧版 v1 迁移：unlockedChapters → progress.normal
      if (data.unlockedChapters && !data.progress) {
        data.progress = {
          easy: [1], normal: data.unlockedChapters.slice(), hard: [1], lunatic: [1],
        };
        delete data.unlockedChapters;
      }
      if (data.upgrade && !data.upgrades) { data.upgrades = data.upgrade; delete data.upgrade; }
      // 补全字段
      if (!data.progress) data.progress = def.progress;
      ['easy', 'normal', 'hard', 'lunatic'].forEach(d => {
        if (!Array.isArray(data.progress[d])) data.progress[d] = [1];
      });
      if (!data.upgrades) data.upgrades = def.upgrades;
      if (!Array.isArray(data.skinsOwned)) data.skinsOwned = ['default'];
      if (!data.skinEquipped) data.skinEquipped = 'default';
      if (!Array.isArray(data.bgOwned)) data.bgOwned = ['blue'];
      if (!data.bgEquipped) data.bgEquipped = 'blue';
      if (!data.keys) data.keys = Object.assign({}, def.keys);
      if (typeof data.coins !== 'number') data.coins = 0;
      if (typeof data.highScore !== 'number') data.highScore = 0;
      if (typeof data.endlessBest !== 'number') data.endlessBest = 0;
      if (typeof data.bossRushUnlocked !== 'boolean') data.bossRushUnlocked = false;
      return data;
    },
    default() {
      return {
        highScore: 0,
        coins: 0,
        endlessBest: 0,
        bossRushUnlocked: false,
        progress: { easy: [1], normal: [1], hard: [1], lunatic: [1] },
        upgrades: { weapon: 0, armor: 0, option: 0 },
        skinsOwned: ['default'],
        skinEquipped: 'default',
        bgOwned: ['blue'],
        bgEquipped: 'blue',
        keys: {
          up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
          morph: 'ShiftLeft', charge: 'KeyX', bomb: 'Space', pause: 'Escape',
        },
      };
    }
  };

  Game.Utils = { math, Input, ObjectPool, GridHash, Shake, Storage };
})(window);
