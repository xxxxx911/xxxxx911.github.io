/* ===== assets.js =====
 * 程序化绘制：玩家、敌机、Boss、子弹、道具、背景
 * 零图片资源，全部 Canvas 路径绘制
 */
(function (global) {
  'use strict';
  const Game = global.Game = global.Game || {};
  const { math } = Game.Utils;

  const Assets = {
    /* ---------- 背景星空（多层视差） ---------- */
    stars: null,
    initStars(w, h) {
      // 3 层星星，每层不同速度与亮度
      const layers = [[], [], []];
      for (let i = 0; i < 60; i++) layers[0].push({ x: math.rand(0, w), y: math.rand(0, h), r: 0.6, s: 18 });
      for (let i = 0; i < 45; i++) layers[1].push({ x: math.rand(0, w), y: math.rand(0, h), r: 1.1, s: 42 });
      for (let i = 0; i < 25; i++) layers[2].push({ x: math.rand(0, w), y: math.rand(0, h), r: 1.7, s: 80 });
      this.stars = layers;
    },
    drawBackground(ctx, w, h, dt, theme) {
      // 主题色调（每个主题：渐变 + 星云配色）
      const themes = {
        blue:    { bg: ['#0a0a23', '#1a1a3e'], neb: ['#6a8aff', '#00f0ff', '#3355aa'] },
        purple:  { bg: ['#0f0820', '#2a1444'], neb: ['#b388ff', '#6a4aff', '#ff44aa'] },
        green:   { bg: ['#06150f', '#0f2a1a'], neb: ['#4dff88', '#00ffaa', '#2a6a4a'] },
        red:     { bg: ['#1a0608', '#33100c'], neb: ['#ff6644', '#ff3366', '#882222'] },
        blood:   { bg: ['#1a0000', '#2a0008'], neb: ['#ff3366', '#aa0044', '#660022'] },
        nebula:  { bg: ['#080518', '#221044'], neb: ['#ff44aa', '#4dc3ff', '#ffd700', '#4dff88'] },
        aurora:  { bg: ['#021018', '#0a2a3a'], neb: ['#4dff88', '#4dc3ff', '#b388ff', '#00ffaa'] },
      };
      const th = themes[theme] || themes.blue;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, th.bg[1]); g.addColorStop(1, th.bg[0]);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // aurora 主题：极光流光带
      if (theme === 'aurora') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const t = performance.now() * 0.0002;
        for (let i = 0; i < 3; i++) {
          const yBase = h * (0.18 + i * 0.28);
          ctx.beginPath();
          for (let x = 0; x <= w; x += 8) {
            const yy = yBase + Math.sin(x * 0.02 + t + i) * 28 + Math.sin(x * 0.05 + t * 2) * 14;
            if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
          }
          ctx.lineWidth = 26 + i * 8;
          const lg = ctx.createLinearGradient(0, yBase - 40, 0, yBase + 40);
          lg.addColorStop(0, 'transparent');
          lg.addColorStop(0.5, th.neb[i % th.neb.length]);
          lg.addColorStop(1, 'transparent');
          ctx.strokeStyle = lg;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 星云团（缓慢漂浮，多色）
      ctx.save();
      ctx.globalAlpha = 0.14;
      const t = performance.now() * 0.00005;
      const nc = th.neb;
      for (let i = 0; i < 4; i++) {
        const nx = (Math.sin(t + i * 1.7) * 0.4 + 0.5) * w;
        const ny = ((t * 30 + i * 180) % (h + 200)) - 100;
        const rg = ctx.createRadialGradient(nx, ny, 0, nx, ny, 200);
        rg.addColorStop(0, nc[i % nc.length]);
        rg.addColorStop(1, 'transparent');
        ctx.fillStyle = rg;
        ctx.fillRect(nx - 200, ny - 200, 400, 400);
      }
      ctx.restore();

      // 流星（偶发掠过）
      if (!this._meteorT) this._meteorT = 2;
      this._meteorT -= dt;
      if (this._meteorT <= 0) {
        this._meteor = { x: math.rand(0, w), y: math.rand(0, h * 0.3), vx: math.rand(150, 280), vy: math.rand(200, 400), life: 1 };
        this._meteorT = math.rand(3, 8);
      }
      if (this._meteor) {
        const m = this._meteor;
        m.x += m.vx * dt; m.y += m.vy * dt; m.life -= dt;
        if (m.life > 0) {
          ctx.save();
          ctx.globalAlpha = m.life;
          const mg = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 0.08, m.y - m.vy * 0.08);
          mg.addColorStop(0, '#fff'); mg.addColorStop(1, 'transparent');
          ctx.strokeStyle = mg; ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - m.vx * 0.08, m.y - m.vy * 0.08);
          ctx.stroke();
          ctx.restore();
        } else this._meteor = null;
      }

      // 星星视差
      const layers = this.stars;
      if (!layers) return;
      for (let l = 0; l < layers.length; l++) {
        const arr = layers[l];
        ctx.fillStyle = l === 2 ? '#fff' : (l === 1 ? '#dde' : '#99a');
        for (const s of arr) {
          s.y += s.s * dt;
          if (s.y > h) { s.y = -2; s.x = math.rand(0, w); }
          ctx.globalAlpha = l === 2 ? 0.95 : (l === 1 ? 0.75 : 0.5);
          ctx.fillRect(s.x, s.y, s.r, s.r);
        }
      }
      ctx.globalAlpha = 1;
    },

    /* ---------- 玩家机体（支持皮肤：配色 + 形状变体） ---------- */
    drawPlayer(ctx, x, y, focus, invul, t, skin) {
      skin = skin || { colors: { body: '#00f0ff', stroke: '#7df0ff', fill: 'rgba(0,180,220,0.35)', flame: '#00f0ff', glow: '#b388ff', core: '#fff' }, shape: 'arrow' };
      const c = skin.colors;
      const shape = skin.shape || 'arrow';
      ctx.save();
      ctx.translate(x, y);
      // 引擎尾焰
      const flame = 14 + Math.sin(t * 0.04) * 4;
      ctx.fillStyle = c.flame;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(-7, 10); ctx.lineTo(0, 10 + flame + 10); ctx.lineTo(7, 10);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(-13, 8); ctx.lineTo(-10, 8 + flame * 0.6); ctx.lineTo(-7, 8);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(13, 8); ctx.lineTo(10, 8 + flame * 0.6); ctx.lineTo(7, 8);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;

      // 主体
      ctx.shadowColor = focus ? c.glow : c.body;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2;
      ctx.strokeStyle = focus ? c.glow : c.stroke;
      ctx.fillStyle = c.fill;
      // 机翼（通用）
      ctx.beginPath();
      ctx.moveTo(-16, 6); ctx.lineTo(-10, -2); ctx.lineTo(-6, 6); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(16, 6); ctx.lineTo(10, -2); ctx.lineTo(6, 6); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // 主体轮廓（按 shape 变体）
      ctx.beginPath();
      switch (shape) {
        case 'diamond':
          ctx.moveTo(0, -16); ctx.lineTo(10, 0); ctx.lineTo(0, 12); ctx.lineTo(-10, 0);
          ctx.closePath(); break;
        case 'wing':
          ctx.moveTo(0, -14); ctx.lineTo(14, 4); ctx.lineTo(10, 10);
          ctx.lineTo(-10, 10); ctx.lineTo(-14, 4);
          ctx.closePath(); break;
        case 'crown':
          ctx.moveTo(-10, 10); ctx.lineTo(-8, -4); ctx.lineTo(-4, -12);
          ctx.lineTo(0, -6); ctx.lineTo(4, -12); ctx.lineTo(8, -4); ctx.lineTo(10, 10);
          ctx.closePath(); break;
        case 'blade':
          ctx.moveTo(0, -18); ctx.lineTo(4, -4); ctx.lineTo(10, 8); ctx.lineTo(4, 10);
          ctx.lineTo(0, 6); ctx.lineTo(-4, 10); ctx.lineTo(-10, 8); ctx.lineTo(-4, -4);
          ctx.closePath(); break;
        default: // arrow
          ctx.moveTo(0, -16); ctx.lineTo(8, 8); ctx.lineTo(4, 10);
          ctx.lineTo(-4, 10); ctx.lineTo(-8, 8);
          ctx.closePath();
      }
      ctx.fill(); ctx.stroke();
      // 驾驶舱核心
      ctx.shadowBlur = 8;
      ctx.fillStyle = c.core;
      ctx.beginPath(); ctx.arc(0, -2, 3, 0, math.TAU); ctx.fill();
      ctx.shadowBlur = 0;

      // 慢速判定点
      if (focus) {
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(0, 0, 4, 0, math.TAU); ctx.stroke();
        ctx.fillStyle = '#ff3366';
        ctx.beginPath(); ctx.arc(0, 0, 2, 0, math.TAU); ctx.fill();
      }
      // 无敌闪烁
      if (invul > 0 && Math.floor(invul * 20) % 2 === 0) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = 'rgba(0,0,0,1)';
        ctx.beginPath(); ctx.arc(0, 0, 22, 0, math.TAU); ctx.fill();
      }
      ctx.restore();
    },

    /* ---------- 副机（小型浮游炮） ---------- */
    drawOption(ctx, x, y, t) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 0.005);
      ctx.shadowColor = '#6a8aff'; ctx.shadowBlur = 10;
      ctx.strokeStyle = '#9ab8ff'; ctx.fillStyle = 'rgba(106,138,255,0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -7); ctx.lineTo(7, 0); ctx.lineTo(0, 7); ctx.lineTo(-7, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, math.TAU); ctx.fill();
      ctx.restore();
    },

    /* ---------- 敌机（按类型绘制） ---------- */
    drawEnemy(ctx, e, t) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const hpRatio = e.hp / e.maxHp;
      ctx.shadowColor = e.glow || '#ff4d4d';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = e.stroke || '#ff8080';
      ctx.fillStyle = e.fill || 'rgba(255,77,77,0.35)';

      switch (e.kind) {
        case 'grunt': // 杂兵 菱形
          ctx.beginPath();
          ctx.moveTo(0, 12); ctx.lineTo(10, 0); ctx.lineTo(0, -10); ctx.lineTo(-10, 0);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          break;
        case 'spreader': // 散弹兵 倒三角
          ctx.beginPath();
          ctx.moveTo(-12, -10); ctx.lineTo(12, -10); ctx.lineTo(0, 12);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          break;
        case 'chaser': // 追踪兵 六边形
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = i / 6 * math.TAU + t * 0.003;
            const px = Math.cos(a) * 11, py = Math.sin(a) * 11;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();
          break;
        case 'defender': // 防御兵 带护盾环
          ctx.beginPath();
          ctx.moveTo(0, 12); ctx.lineTo(11, 4); ctx.lineTo(11, -4); ctx.lineTo(0, -12); ctx.lineTo(-11, -4); ctx.lineTo(-11, 4);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = 'rgba(100,200,255,0.6)';
          ctx.beginPath(); ctx.arc(0, 0, 16, 0, math.TAU); ctx.stroke();
          break;
        case 'kamikaze': // 自爆兵 闪红三角
          ctx.fillStyle = Math.floor(t * 0.02) % 2 ? 'rgba(255,77,77,0.5)' : 'rgba(255,200,0,0.5)';
          ctx.beginPath();
          ctx.moveTo(0, 14); ctx.lineTo(10, -10); ctx.lineTo(-10, -10);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          break;
        case 'elite': // 精英 多边形组合
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const a = i / 8 * math.TAU;
            const r = i % 2 ? 14 : 9;
            const px = Math.cos(a) * r, py = Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ffcc4d';
          ctx.beginPath(); ctx.arc(0, 0, 4, 0, math.TAU); ctx.fill();
          break;
        default:
          ctx.beginPath(); ctx.arc(0, 0, 10, 0, math.TAU); ctx.fill(); ctx.stroke();
      }
      ctx.shadowBlur = 0;

      // 血条（受伤时显示）
      if (hpRatio < 1 && e.maxHp > 1) {
        const bw = 22;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(-bw / 2, -20, bw, 3);
        ctx.fillStyle = hpRatio > 0.5 ? '#4dff88' : (hpRatio > 0.25 ? '#ffcc4d' : '#ff3366');
        ctx.fillRect(-bw / 2, -20, bw * hpRatio, 3);
      }
      ctx.restore();
    },

    /* ---------- Boss：终焉之核（多边形核心 + 旋转外环炮台） ---------- */
    drawBoss(ctx, b, t) {
      ctx.save();
      ctx.translate(b.x, b.y);
      const phase = b.phase;
      // 外环（旋转）
      ctx.save();
      ctx.rotate(t * 0.0006);
      ctx.strokeStyle = 'rgba(179,136,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, b.radius + 30, 0, math.TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, b.radius + 18, 0, math.TAU); ctx.stroke();
      // 外环炮台（4 个，可被破坏）
      for (let i = 0; i < 4; i++) {
        if (b.turrets[i] <= 0) continue;
        const a = i / 4 * math.TAU;
        const tx = Math.cos(a) * (b.radius + 24);
        const ty = Math.sin(a) * (b.radius + 24);
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(a);
        ctx.fillStyle = '#b388ff';
        ctx.strokeStyle = '#e0c8ff';
        ctx.shadowColor = '#b388ff'; ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(8, 0); ctx.lineTo(-4, 5); ctx.lineTo(-4, -5);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // 中环（反向旋转）
      ctx.save();
      ctx.rotate(-t * 0.001);
      ctx.strokeStyle = 'rgba(255,200,80,0.6)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * math.TAU;
        const x1 = Math.cos(a) * (b.radius - 4), y1 = Math.sin(a) * (b.radius - 4);
        const x2 = Math.cos(a) * (b.radius + 4), y2 = Math.sin(a) * (b.radius + 4);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
      ctx.restore();

      // 核心（六边形多层）
      const weak = b.weakOpen; // 弱点开启
      const coreColor = weak ? '#ff3366' : (phase >= 4 ? '#ff6644' : '#b388ff');
      ctx.shadowColor = coreColor; ctx.shadowBlur = 20;
      ctx.strokeStyle = '#fff';
      ctx.fillStyle = weak ? 'rgba(255,80,120,0.6)' : 'rgba(140,90,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * math.TAU + t * 0.001;
        const px = Math.cos(a) * b.radius * 0.6, py = Math.sin(a) * b.radius * 0.6;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // 内核能量球
      const pulse = 0.7 + Math.sin(t * 0.008) * 0.3;
      ctx.fillStyle = weak ? '#ffaaaa' : '#e0c8ff';
      ctx.shadowBlur = 30;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * 0.3 * pulse, 0, math.TAU);
      ctx.fill();
      ctx.shadowBlur = 0;

      // 狂暴光环
      if (b.enraged) {
        ctx.strokeStyle = 'rgba(255,80,80,0.6)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, b.radius + 50 + Math.sin(t * 0.01) * 6, 0, math.TAU); ctx.stroke();
      }
      ctx.restore();
    },

    /* ---------- 通用 Boss（其他 Boss 用简化绘制） ---------- */
    drawGenericBoss(ctx, b, t) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(t * 0.0008);
      ctx.shadowColor = b.glow || '#b388ff'; ctx.shadowBlur = 18;
      ctx.strokeStyle = b.stroke || '#e0c8ff';
      ctx.fillStyle = b.fill || 'rgba(179,136,255,0.4)';
      ctx.lineWidth = 2;
      const r = b.radius;
      ctx.beginPath();
      const sides = b.sides || 6;
      for (let i = 0; i < sides; i++) {
        const a = i / sides * math.TAU;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, math.TAU); ctx.fill();
      ctx.restore();
    },

    /* ---------- 子弹 ---------- */
    drawBullet(ctx, b) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.shadowColor = b.color; ctx.shadowBlur = 8;
      ctx.fillStyle = b.color;
      if (b.shape === 'laser') {
        ctx.fillRect(-2, -b.len, 4, b.len);
      } else if (b.shape === 'orb') {
        ctx.beginPath(); ctx.arc(0, 0, b.r, 0, math.TAU); ctx.fill();
      } else if (b.shape === 'arrow') {
        ctx.rotate(b.angle + Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -b.r * 1.5); ctx.lineTo(b.r, b.r); ctx.lineTo(-b.r, b.r);
        ctx.closePath(); ctx.fill();
      } else { // dart
        ctx.beginPath(); ctx.arc(0, 0, b.r, 0, math.TAU); ctx.fill();
      }
      // 高光核心
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, 0, b.r * 0.4, 0, math.TAU); ctx.fill();
      ctx.restore();
    },

    /* ---------- 道具 ---------- */
    drawPowerUp(ctx, p, t) {
      const colors = {
        P: ['#ffcc4d', '#fff'], O: ['#4dff88', '#fff'], B: ['#ff4d4d', '#fff'],
        E: ['#b388ff', '#fff'], S: ['#4dc3ff', '#fff'], H: ['#ff6688', '#fff'],
        F: ['#ffd700', '#fff'], star: ['#ffcc4d', '#fff'], coin: ['#ffd700', '#fff'],
      };
      const [c1, c2] = colors[p.type] || ['#fff', '#fff'];
      ctx.save();
      ctx.translate(p.x, p.y);
      const bob = Math.sin(t * 0.006 + p.x) * 2;
      ctx.translate(0, bob);
      ctx.shadowColor = c1; ctx.shadowBlur = 12;
      ctx.strokeStyle = c2; ctx.fillStyle = c1; ctx.lineWidth = 2;
      if (p.type === 'coin') {
        // 金币：旋转圆形 + 高光 + ¥
        ctx.rotate(t * 0.003);
        ctx.beginPath(); ctx.arc(0, 0, 11, 0, math.TAU);
        ctx.fill(); ctx.stroke();
        ctx.rotate(-t * 0.003);
        const cg = ctx.createRadialGradient(-3, -3, 0, 0, 0, 11);
        cg.addColorStop(0, 'rgba(255,255,255,0.55)');
        cg.addColorStop(1, 'transparent');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(0, 0, 11, 0, math.TAU); ctx.fill();
        ctx.fillStyle = '#5a3a00';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('¥', 0, 1);
      } else {
        ctx.rotate(t * 0.002);
        const s = 11;
        ctx.beginPath();
        ctx.moveTo(-s + 3, -s); ctx.lineTo(s - 3, -s); ctx.lineTo(s, -s + 3);
        ctx.lineTo(s, s - 3); ctx.lineTo(s - 3, s); ctx.lineTo(-s + 3, s);
        ctx.lineTo(-s, s - 3); ctx.lineTo(-s, -s + 3); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.rotate(-t * 0.002);
        ctx.fillStyle = '#050818';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(p.type === 'star' ? '★' : p.type, 0, 1);
      }
      ctx.restore();
    },

    /* ---------- 皮肤预览（商店用，放大绘制） ---------- */
    drawSkinPreview(ctx, x, y, skin, t, scale) {
      ctx.save();
      ctx.translate(x, y);
      const sc = scale || 1.8;
      ctx.scale(sc, sc);
      this.drawPlayer(ctx, 0, 0, false, 0, t, skin);
      ctx.restore();
    },

    /* ---------- 粒子 ---------- */
    drawParticle(ctx, p) {
      ctx.save();
      ctx.globalAlpha = p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color; ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, math.TAU);
      ctx.fill();
      ctx.restore();
    },
  };

  /* 爆炸特效：粒子环 + 光环 */
  function explosion(ctx, pool, x, y, color, count, power) {
    count = count || 16; power = power || 1;
    for (let i = 0; i < count; i++) {
      const p = pool.obtain();
      const a = (i / count) * math.TAU + math.rand(-0.2, 0.2);
      const sp = math.rand(60, 180) * power;
      p.x = x; p.y = y;
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
      p.life = p.maxLife = math.rand(0.3, 0.6);
      p.r = math.rand(2, 4) * power;
      p.color = color;
    }
    // 光环
    const ring = pool.obtain();
    ring.x = x; ring.y = y; ring.vx = 0; ring.vy = 0;
    ring.life = ring.maxLife = 0.3;
    ring.r = 4 * power; ring.color = color; ring.ring = true;
  }

  Game.Assets = Assets;
  Game.FX = { explosion };
})(window);
