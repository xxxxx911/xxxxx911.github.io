/* ===== patterns.js =====
 * 弹幕图案生成库，向 bullets 数组注入子弹
 * 所有函数接收一个 ctx 对象：{ bullets, x, y, speed, ... }
 */
(function (global) {
  'use strict';
  const Game = global.Game = global.Game || {};
  const { math } = Game.Utils;

  // 创建一颗子弹的辅助
  function mk(bullets, x, y, vx, vy, opts) {
    const b = bullets.obtain();
    b.x = x; b.y = y; b.vx = vx; b.vy = vy;
    b.r = (opts && opts.r) || 5;
    b.color = (opts && opts.color) || '#ff00aa';
    b.shape = (opts && opts.shape) || 'orb';
    b.angle = Math.atan2(vy, vx);
    b.damage = (opts && opts.damage) || 1;
    b.life = (opts && opts.life) || 6;
    b.homing = (opts && opts.homing) || 0;
    b.target = (opts && opts.target) || null;
    b.len = (opts && opts.len) || 16;
    b.owner = 'enemy';
    b.grazed = false;
    return b;
  }

  const Patterns = {
    /* 圆形放射 */
    ring(bullets, x, y, count, speed, angleOffset, opts) {
      for (let i = 0; i < count; i++) {
        const a = angleOffset + (i / count) * math.TAU;
        mk(bullets, x, y, Math.cos(a) * speed, Math.sin(a) * speed, opts);
      }
    },
    /* 扇形散射 */
    fan(bullets, x, y, count, speed, centerAngle, spread, opts) {
      for (let i = 0; i < count; i++) {
        const a = count === 1 ? centerAngle : centerAngle - spread / 2 + (i / (count - 1)) * spread;
        mk(bullets, x, y, Math.cos(a) * speed, Math.sin(a) * speed, opts);
      }
    },
    /* 朝向目标射击 */
    aim(bullets, x, y, tx, ty, speed, opts) {
      const a = math.angle(x, y, tx, ty);
      mk(bullets, x, y, Math.cos(a) * speed, Math.sin(a) * speed, opts);
    },
    /* 朝目标扇形 */
    aimFan(bullets, x, y, tx, ty, count, speed, spread, opts) {
      const ca = math.angle(x, y, tx, ty);
      Patterns.fan(bullets, x, y, count, speed, ca, spread, opts);
    },
    /* 螺旋弹幕（单帧注入若干条，外部循环调用） */
    spiral(bullets, x, y, count, speed, angleOffset, opts) {
      Patterns.ring(bullets, x, y, count, speed, angleOffset, opts);
    },
    /* 追踪弹 */
    homing(bullets, x, y, target, speed, opts) {
      const a = math.angle(x, y, target.x, target.y);
      const o = Object.assign({ homing: 2.5, target, r: 6, color: '#ffaa00', shape: 'arrow' }, opts);
      mk(bullets, x, y, Math.cos(a) * speed, Math.sin(a) * speed, o);
    },
    /* 交叉网状（两环错位） */
    crossGrid(bullets, x, y, count, speed, opts) {
      Patterns.ring(bullets, x, y, count, speed, 0, opts);
      Patterns.ring(bullets, x, y, count, speed, math.TAU / count / 2, opts);
    },
    /* 激光扫射（生成一束高速长激光） */
    laserSweep(bullets, x, y, angle, opts) {
      const speed = 900;
      const o = Object.assign({ r: 4, color: '#ff3366', shape: 'laser', len: 60, damage: 2 }, opts);
      mk(bullets, x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, o);
    },
    /* 弹幕墙推进（水平一排） */
    wall(bullets, x, y, count, spacing, speed, opts) {
      for (let i = 0; i < count; i++) {
        mk(bullets, x + (i - count / 2) * spacing, y, 0, speed, opts);
      }
    },
    /* 随机散射 */
    scatter(bullets, x, y, count, speed, opts) {
      for (let i = 0; i < count; i++) {
        const a = math.rand(0, math.TAU);
        const s = speed * math.rand(0.6, 1.1);
        mk(bullets, x, y, Math.cos(a) * s, Math.sin(a) * s, opts);
      }
    },
  };

  Game.Patterns = Patterns;
  Game._mkBullet = mk;
})(window);
