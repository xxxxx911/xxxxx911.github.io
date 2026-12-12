/* ===== entities.js =====
 * 实体类：Particle / Bullet / PowerUp / Player / Enemy / Boss
 * 全部支持对象池复用，提供 reset 方法
 */
(function (global) {
  'use strict';
  const Game = global.Game = global.Game || {};
  const { math } = Game.Utils;
  const { Assets, Patterns, FX, Audio } = Game;

  /* ============ 粒子 ============ */
  class Particle {
    constructor() { this.reset(); }
    reset() {
      this.x = 0; this.y = 0; this.vx = 0; this.vy = 0;
      this.life = 0; this.maxLife = 1;
      this.r = 2; this.color = '#fff'; this.ring = false;
    }
    update(dt) {
      this.life -= dt;
      if (this.life <= 0) return false;
      if (this.ring) { this.r += 180 * dt; return true; }
      this.x += this.vx * dt; this.y += this.vy * dt;
      this.vx *= 0.94; this.vy *= 0.94;
      return true;
    }
    draw(ctx) {
      if (this.ring) {
        ctx.save();
        ctx.globalAlpha = this.life / this.maxLife;
        ctx.strokeStyle = this.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(this.x, this.y, this.r, 0, math.TAU); ctx.stroke();
        ctx.restore();
      } else Assets.drawParticle(ctx, this);
    }
  }

  /* ============ 子弹 ============ */
  class Bullet {
    constructor() { this.reset(); }
    reset() {
      this.x = 0; this.y = 0; this.vx = 0; this.vy = 0;
      this.r = 5; this.color = '#4dc3ff'; this.shape = 'orb';
      this.angle = 0; this.damage = 1; this.life = 6;
      this.owner = 'player'; this.homing = 0; this.target = null;
      this.len = 16; this.grazed = false; this.pierce = 0;
    }
    update(dt, player) {
      this.life -= dt;
      if (this.life <= 0) return false;
      if (this.homing > 0 && this.target && this.target.alive) {
        const desired = math.angle(this.x, this.y, this.target.x, this.target.y);
        const cur = Math.atan2(this.vy, this.vx);
        const diff = math.angleDiff(cur, desired);
        const na = cur + math.clamp(diff, -this.homing * dt, this.homing * dt);
        const sp = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
        this.vx = Math.cos(na) * sp; this.vy = Math.sin(na) * sp;
        this.angle = na;
      }
      this.x += this.vx * dt; this.y += this.vy * dt;
      return true;
    }
    draw(ctx) { Assets.drawBullet(ctx, this); }
    isOffscreen(w, h) {
      return this.x < -40 || this.x > w + 40 || this.y < -40 || this.y > h + 40;
    }
  }

  /* ============ 道具 ============ */
  class PowerUp {
    constructor() { this.reset(); }
    reset() {
      this.x = 0; this.y = 0; this.vx = 0; this.vy = 60;
      this.type = 'P'; this.life = 12; this.r = 12;
    }
    update(dt, player) {
      this.life -= dt;
      if (this.life <= 0) return false;
      // 磁吸效果
      const d = math.dist(this.x, this.y, player.x, player.y);
      if (d < 110 || (player.collectRange && d < player.collectRange)) {
        const a = math.angle(this.x, this.y, player.x, player.y);
        const sp = d < 50 ? 360 : 200;
        this.vx = Math.cos(a) * sp; this.vy = Math.sin(a) * sp;
      } else { this.vy = 60; this.vx *= 0.96; }
      this.x += this.vx * dt; this.y += this.vy * dt;
      return true;
    }
    draw(ctx, t) { Assets.drawPowerUp(ctx, this, t); }
    isOffscreen(h) { return this.y > h + 30; }
  }

  /* ============ 玩家 ============ */
  class Player {
    constructor(config) {
      this.reset(config);
    }
    reset(config) {
      config = config || {};
      this.x = config.x || 0; this.y = config.y || 0;
      this.radius = 4; // 判定点
      this.collectRange = 50;
      this.speed = 320; this.slowSpeed = 140;
      this.maxHp = 3 + (config.armor || 0); this.hp = this.maxHp;
      this.shield = 0;
      this.power = config.weaponLevel || 1; // 1-5
      this.energy = 100; this.maxEnergy = 100;
      this.bombs = config.bombs || 3; this.maxBombs = 5;
      this.options = config.options || 0; // 副机数 0-2
      this.focus = false;
      this.fireTimer = 0; this.fireRate = 0.1;
      this.chargeTime = 0; this.charging = false;
      this.invul = 1.5; // 出生无敌
      this.alive = true;
      this.morphTimer = 0; // 形态切换动画
      this.bombFlash = 0;
      this.engineT = 0;
      this.skin = null; // 皮肤配置（由外部设置）
    }
    update(dt, input, w, h, weapons) {
      if (!this.alive) return;
      this.engineT += 1;
      if (this.invul > 0) this.invul -= dt;
      if (this.bombFlash > 0) this.bombFlash -= dt;

      // 移动（使用动作映射 + WASD 备用）
      let dx = 0, dy = 0;
      if (input.actionDown('left') || input.isDown('KeyA')) dx -= 1;
      if (input.actionDown('right') || input.isDown('KeyD')) dx += 1;
      if (input.actionDown('up') || input.isDown('KeyW')) dy -= 1;
      if (input.actionDown('down') || input.isDown('KeyS')) dy += 1;
      // 触屏拖动
      if (input.pointer.down) {
        const tx = input.pointer.x, ty = input.pointer.y - 40; // 手指略上方
        const d = math.dist(this.x, this.y, tx, ty);
        if (d > 2) {
          dx = (tx - this.x) / d; dy = (ty - this.y) / d;
        }
      }
      if (dx || dy) {
        const len = Math.sqrt(dx * dx + dy * dy);
        dx /= len; dy /= len;
        const sp = this.focus ? this.slowSpeed : this.speed;
        this.x += dx * sp * dt; this.y += dy * sp * dt;
      }
      // 边界
      this.x = math.clamp(this.x, 16, w - 16);
      this.y = math.clamp(this.y, 16, h - 16);

      // 形态切换（自定义 morph 键 / 右键）—— 消费式避免一帧多步重复
      if (input.consumeAction('morph')) {
        this.focus = !this.focus; this.morphTimer = 0.3;
        Audio.play('select');
      }
      if (this.morphTimer > 0) this.morphTimer -= dt;

      // 射击（自动）
      this.fireTimer -= dt;
      if (this.fireTimer <= 0) {
        weapons.playerShoot(this);
        this.fireTimer = this.focus ? 0.08 : 0.11;
      }

      // 蓄力（自定义 charge 键长按）
      const chargeKey = input.actionDown('charge');
      if (chargeKey && this.energy >= 5) {
        this.charging = true;
        this.chargeTime += dt;
        this.energy = Math.max(0, this.energy - dt * 20);
        if (this.chargeTime > 0.15 && Math.random() < 0.3) {
          // 蓄力粒子
        }
      } else if (this.charging) {
        // 释放
        if (this.chargeTime >= 0.4) {
          weapons.releaseCharge(this, this.chargeTime);
          Audio.play('release');
        }
        this.charging = false; this.chargeTime = 0;
      } else {
        // 能量回复
        this.energy = Math.min(this.maxEnergy, this.energy + dt * 12);
      }

      // 炸弹（自定义 bomb 键 / 触屏双击）
      if (input.consumeAction('bomb') && this.bombs > 0 && this.bombFlash <= 0) {
        this.useBomb(weapons);
      }
    }
    useBomb(weapons) {
      this.bombs--;
      this.bombFlash = 0.8;
      this.invul = Math.max(this.invul, 1.2);
      weapons.detonateBomb(this);
      Audio.play('bomb');
    }
    hit(damage) {
      if (this.invul > 0) return false;
      if (this.shield > 0) { this.shield--; this.invul = 0.8; Audio.play('hit'); return false; }
      this.hp -= damage || 1;
      this.invul = 1.6;
      this.power = Math.max(1, this.power - 1);
      Game.Utils.Shake.add(10);
      Audio.play('hurt');
      if (this.hp <= 0) { this.hp = 0; this.alive = false; }
      return true;
    }
    draw(ctx, t) { Assets.drawPlayer(ctx, this.x, this.y, this.focus, this.invul, this.engineT, this.skin); }
    drawOptions(ctx, t) {
      for (let i = 0; i < this.options; i++) {
        const a = (i / 2) * 0.8 + Math.PI / 2;
        const ox = this.x + Math.cos(a) * 26, oy = this.y + Math.sin(a) * 26;
        Assets.drawOption(ctx, ox, oy, t);
      }
    }
  }

  /* ============ 敌机 ============ */
  class Enemy {
    constructor() { this.reset(); }
    reset() {
      this.x = 0; this.y = 0; this.vx = 0; this.vy = 0;
      this.kind = 'grunt'; this.hp = 1; this.maxHp = 1;
      this.radius = 12; this.fireTimer = 0; this.fireInterval = 1.5;
      this.life = 30; this.alive = true; this.t = 0;
      this.score = 100; this.dropChance = 0.05; this.dropType = null;
      this.pattern = null; this.patternArgs = null;
      this.moveType = 'down'; this.moveArgs = null;
      this.glow = '#ff4d4d'; this.stroke = '#ff8080'; this.fill = 'rgba(255,77,77,0.35)';
      this.aimAtPlayer = true; this.angle = Math.PI / 2;
    }
    setup(cfg, x, y, player, difficulty) {
      Object.assign(this, {
        kind: cfg.kind, hp: cfg.hp * (difficulty.hpMul || 1), radius: cfg.radius || 12,
        score: cfg.score, dropChance: cfg.dropChance, dropType: cfg.dropType || null,
        fireInterval: (cfg.fireInterval || 1.6) / (difficulty.fireMul || 1),
        pattern: cfg.pattern, patternArgs: cfg.patternArgs || {},
        moveType: cfg.moveType || 'down', moveArgs: cfg.moveArgs || {},
        glow: cfg.glow, stroke: cfg.stroke, fill: cfg.fill,
        aimAtPlayer: cfg.aimAtPlayer !== false,
      });
      this.maxHp = this.hp;
      this.x = x; this.y = y;
      this.vx = cfg.vx || 0; this.vy = cfg.vy || 80;
      this.fireTimer = (cfg.fireDelay || cfg.fireInterval || 1.5) * 0.5;
      this.t = 0;
    }
    update(dt, player, bullets) {
      this.t += dt; this.life -= dt;
      if (this.life <= 0) return false;
      // 移动模式
      switch (this.moveType) {
        case 'down': this.x += this.vx * dt; this.y += this.vy * dt; break;
        case 'sine': this.y += this.vy * dt; this.x += Math.sin(this.t * 2) * 60 * dt; break;
        case 'chase': {
          const a = math.angle(this.x, this.y, player.x, player.y);
          this.x += Math.cos(a) * this.vy * dt * 0.5;
          this.y += Math.sin(a) * this.vy * dt * 0.5 + 40 * dt;
          break;
        }
        case 'dive': {
          if (this.t < 1.2) this.y += 40 * dt;
          else { const a = math.angle(this.x, this.y, player.x, player.y); this.x += Math.cos(a) * 260 * dt; this.y += Math.sin(a) * 260 * dt; }
          break;
        }
        case 'hover': {
          if (this.y < (this.moveArgs.y || 120)) this.y += this.vy * dt;
          else { this.x += Math.sin(this.t * 1.5) * 80 * dt; }
          break;
        }
        case 'side': this.x += this.vx * dt; this.y += this.vy * dt; break;
      }
      // 射击
      this.fireTimer -= dt;
      if (this.fireTimer <= 0 && this.pattern && this.y > 0) {
        this.fireTimer = this.fireInterval;
        this.shoot(player, bullets);
      }
      return true; // 存活；出界由外部 isOffscreen 判断
    }
    shoot(player, bullets) {
      const a = this.patternArgs;
      const target = this.aimAtPlayer ? player : { x: this.x, y: 9999 };
      switch (this.pattern) {
        case 'single': Patterns.aim(bullets, this.x, this.y, target.x, target.y, a.speed || 160, a.opts); break;
        case 'fan': Patterns.aimFan(bullets, this.x, this.y, target.x, target.y, a.count || 3, a.speed || 140, a.spread || 0.5, a.opts); break;
        case 'ring': Patterns.ring(bullets, this.x, this.y, a.count || 8, a.speed || 120, a.offset || 0, a.opts); break;
        case 'spiral': Patterns.ring(bullets, this.x, this.y, a.count || 4, a.speed || 130, this.t * 3, a.opts); break;
        case 'homing': Patterns.homing(bullets, this.x, this.y, target, a.speed || 120, a.opts); break;
        case 'wall': Patterns.wall(bullets, this.x, this.y, a.count || 5, a.spacing || 36, a.speed || 100, a.opts); break;
      }
    }
    hit(damage) {
      this.hp -= damage;
      return this.hp <= 0;
    }
    draw(ctx, t) { Assets.drawEnemy(ctx, this, t); }
    isOffscreen(w, h) { return this.y > h + 60 || this.x < -60 || this.x > w + 60; }
  }

  /* ============ Boss：终焉之核 ============ */
  class Boss {
    constructor() { this.reset(); }
    reset() {
      this.x = 0; this.y = 0; this.vx = 0; this.vy = 0;
      this.hp = 1000; this.maxHp = 1000;
      this.radius = 50; this.alive = true;
      this.phase = 1; this.maxPhase = 5;
      this.t = 0; this.phaseTimer = 0;
      this.fireTimer = 0; this.actionTimer = 0;
      this.actionIdx = 0; this.weakOpen = false; this.weakTimer = 0;
      this.turrets = [1, 1, 1, 1]; // 4 个外环炮台存活状态
      this.enraged = false; this.isBoss = true;
      this.kind = 'final'; this.score = 50000;
      this.entryY = -80; this.entering = true;
      this.patternState = 0; this.subTimer = 0;
      this.glow = '#b388ff'; this.stroke = '#e0c8ff'; this.fill = 'rgba(179,136,255,0.4)';
      this.sides = 6;
    }
    setup(cfg, x, y, player, difficulty) {
      this.maxHp = Math.floor(cfg.hp * (difficulty.hpMul || 1));
      this.hp = this.maxHp;
      this.phase = 1; this.maxPhase = cfg.maxPhase || 5;
      this.radius = cfg.radius || 50;
      this.kind = cfg.kind || 'final';
      this.score = cfg.score || 50000;
      this.glow = cfg.glow; this.stroke = cfg.stroke; this.fill = cfg.fill;
      this.sides = cfg.sides || 6;
      this.x = x; this.y = -80; this.entering = true;
      this.turrets = cfg.turrets ? [1, 1, 1, 1] : null;
      this.cfg = cfg;
    }
    update(dt, player, bullets, spawnEnemy) {
      this.t += dt;
      if (this.entering) {
        this.y += 50 * dt;
        if (this.y >= 110) { this.y = 110; this.entering = false; }
        return true;
      }
      // 水平摆动
      this.x = (Game._w || 480) / 2 + Math.sin(this.t * 0.6) * 120;

      // 阶段切换检测
      const hpRatio = this.hp / this.maxHp;
      const newPhase = hpRatio > 0.75 ? 1 : hpRatio > 0.5 ? 2 : hpRatio > 0.3 ? 3 : hpRatio > 0.1 ? 4 : 5;
      if (newPhase !== this.phase) {
        this.phase = newPhase;
        this.onPhaseChange(bullets, player);
      }
      // 狂暴
      if (hpRatio < 0.3 && !this.enraged) { this.enraged = true; }

      // 弱点窗口
      this.weakTimer -= dt;
      if (this.weakTimer <= 0) {
        this.weakOpen = !this.weakOpen;
        this.weakTimer = this.weakOpen ? 3 : 8;
      }

      // 行动
      const speedMul = this.enraged ? 0.5 : 1;
      this.fireTimer -= dt;
      if (this.fireTimer <= 0) {
        this.fireTimer = (this.cfg && this.cfg.fireInterval || 1.2) * speedMul;
        this.act(player, bullets, spawnEnemy);
      }
      return this.alive;
    }
    onPhaseChange(bullets, player) {
      // 清空敌方子弹（阶段切换福利）
      bullets.forEach(b => { if (b.owner === 'enemy') bullets.release(b); });
      Game.Utils.Shake.add(16);
      Audio.play('phase');
      this.weakOpen = true; this.weakTimer = 4;
      this.actionIdx = 0; this.fireTimer = 1.0;
    }
    act(player, bullets, spawnEnemy) {
      if (this.kind === 'final') {
        this.actFinal(player, bullets, spawnEnemy);
      } else {
        this.actGeneric(player, bullets, spawnEnemy);
      }
    }
    /* 终焉之核 5 阶段行为 */
    actFinal(player, bullets, spawnEnemy) {
      const P = Patterns;
      const opts = { color: '#ff00aa', r: 5 };
      const optsAim = { color: '#ff6644', r: 6, shape: 'arrow' };
      const speed = this.enraged ? 1.25 : 1;
      switch (this.phase) {
        case 1:
          // 外环炮台放射 + 偶发激光
          if (this.turrets) {
            for (let i = 0; i < 4; i++) {
              if (this.turrets[i] <= 0) continue;
              const a = i / 4 * math.TAU + this.t * 0.5;
              const tx = this.x + Math.cos(a) * (this.radius + 24);
              const ty = this.y + Math.sin(a) * (this.radius + 24);
              P.ring(bullets, tx, ty, 8, 130 * speed, this.t * 2, opts);
            }
          } else {
            P.ring(bullets, this.x, this.y, 12, 130 * speed, this.t * 2, opts);
          }
          if (this.actionIdx % 3 === 1) P.aimFan(bullets, this.x, this.y, player.x, player.y, 5, 200, 0.6, optsAim);
          break;
        case 2:
          // 螺旋弹幕 + 召唤护卫
          P.spiral(bullets, this.x, this.y, 6, 120 * speed, this.t * 4, opts);
          if (this.actionIdx % 2 === 0 && spawnEnemy) {
            spawnEnemy('chaser', this.x - 40, this.y, player);
            spawnEnemy('chaser', this.x + 40, this.y, player);
          }
          break;
        case 3:
          // 弹幕墙推进 + 核心放射
          P.wall(bullets, this.x - 80, this.y + 40, 7, 28, 90 * speed, { color: '#b388ff', r: 5 });
          if (this.weakOpen) P.ring(bullets, this.x, this.y, 16, 150 * speed, this.t, { color: '#ff3366', r: 5 });
          break;
        case 4:
          // 狂暴 三模式随机
          const mode = this.actionIdx % 3;
          if (mode === 0) P.ring(bullets, this.x, this.y, 18, 150 * speed, this.t * 3, opts);
          else if (mode === 1) P.aimFan(bullets, this.x, this.y, player.x, player.y, 7, 220, 0.9, optsAim);
          else P.spiral(bullets, this.x, this.y, 8, 140 * speed, -this.t * 5, { color: '#b388ff', r: 5 });
          break;
        case 5:
          // 最终弹幕地狱
          P.ring(bullets, this.x, this.y, 20, 160 * speed, this.t * 4, { color: '#ff3366', r: 5 });
          P.spiral(bullets, this.x, this.y, 6, 130 * speed, -this.t * 6, { color: '#b388ff', r: 5 });
          if (this.actionIdx % 2 === 0) P.aimFan(bullets, this.x, this.y, player.x, player.y, 9, 240, 1.1, optsAim);
          break;
      }
      this.actionIdx++;
    }
    /* 通用 Boss 行为（其他章节 Boss） */
    actGeneric(player, bullets, spawnEnemy) {
      const P = Patterns;
      const opts = { color: '#ff00aa', r: 5 };
      const optsAim = { color: '#ff6644', r: 6, shape: 'arrow' };
      const speed = this.enraged ? 1.25 : 1;
      const mode = (this.phase - 1 + this.actionIdx) % 3;
      if (mode === 0) P.ring(bullets, this.x, this.y, 10 + this.phase * 2, 130 * speed, this.t * 2, opts);
      else if (mode === 1) P.aimFan(bullets, this.x, this.y, player.x, player.y, 3 + this.phase, 200, 0.7, optsAim);
      else P.spiral(bullets, this.x, this.y, 5, 140 * speed, this.t * 4, opts);
      this.actionIdx++;
    }
    hit(damage) {
      // 部位破坏判定由外部处理，这里只扣血
      this.hp -= damage;
      if (this.hp <= 0) { this.hp = 0; this.alive = false; return true; }
      return false;
    }
    // 尝试破坏炮台（点击外环位置），返回是否命中炮台
    tryHitTurret(x, y, damage) {
      if (!this.turrets) return false;
      for (let i = 0; i < 4; i++) {
        if (this.turrets[i] <= 0) continue;
        const a = i / 4 * math.TAU;
        const tx = this.x + Math.cos(a) * (this.radius + 24);
        const ty = this.y + Math.sin(a) * (this.radius + 24);
        if (math.dist(x, y, tx, ty) < 16) {
          this.turrets[i] -= damage;
          if (this.turrets[i] <= 0) { this.turrets[i] = 0; Audio.play('explode'); }
          return true;
        }
      }
      return false;
    }
    draw(ctx, t) {
      if (this.kind === 'final') Assets.drawBoss(ctx, this, t);
      else Assets.drawGenericBoss(ctx, this, t);
    }
  }

  Game.Particle = Particle;
  Game.Bullet = Bullet;
  Game.PowerUp = PowerUp;
  Game.Player = Player;
  Game.Enemy = Enemy;
  Game.Boss = Boss;
})(window);
