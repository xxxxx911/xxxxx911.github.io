/* ===== systems.js =====
 * 系统层：武器系统、碰撞系统、计分系统
 */
(function (global) {
  'use strict';
  const Game = global.Game = global.Game || {};
  const { math } = Game.Utils;
  const { Patterns, FX, Audio } = Game;

  /* ============ 武器系统 ============ */
  const Weapons = {
    /* 玩家自动射击（根据火力等级和形态） */
    playerShoot(player, opts) {
      opts = opts || {};
      const bullets = opts.bullets || Game._game.bullets;
      const pw = player.power;
      const mk = (x, y, vx, vy, extra) => {
        const b = bullets.obtain();
        b.x = x; b.y = y; b.vx = vx; b.vy = vy;
        b.r = 4; b.color = player.focus ? '#b388ff' : '#4dc3ff';
        b.shape = player.focus ? 'laser' : 'orb';
        b.angle = Math.atan2(vy, vx);
        b.damage = player.focus ? 2 : 1;
        b.owner = 'player'; b.life = 2; b.len = 18;
        b.pierce = player.focus ? 1 : 0;
        if (extra) Object.assign(b, extra);
        b.grazed = false;
        return b;
      };
      const speed = player.focus ? 720 : 600;
      const focus = player.focus;
      Audio.play(focus ? 'shootFocus' : 'shoot');

      if (focus) {
        // 集束：直线上方多条激光
        mk(player.x, player.y - 14, 0, -speed);
        if (pw >= 2) { mk(player.x - 8, player.y - 8, 0, -speed); mk(player.x + 8, player.y - 8, 0, -speed); }
        if (pw >= 3) mk(player.x, player.y - 14, 0, -speed, { damage: 3, r: 6 });
        if (pw >= 4) { mk(player.x - 14, player.y - 4, 0, -speed); mk(player.x + 14, player.y - 4, 0, -speed); }
        if (pw >= 5) mk(player.x, player.y - 14, 0, -speed, { damage: 4, r: 8, pierce: 2 });
      } else {
        // 宽束：扇形散射
        const spread = 0.18;
        mk(player.x, player.y - 14, 0, -speed);
        if (pw >= 2) { mk(player.x - 6, player.y - 10, -Math.sin(spread) * speed, -Math.cos(spread) * speed); mk(player.x + 6, player.y - 10, Math.sin(spread) * speed, -Math.cos(spread) * speed); }
        if (pw >= 3) { mk(player.x - 12, player.y - 6, -Math.sin(spread * 2) * speed, -Math.cos(spread * 2) * speed); mk(player.x + 12, player.y - 6, Math.sin(spread * 2) * speed, -Math.cos(spread * 2) * speed); }
        if (pw >= 4) { mk(player.x, player.y - 14, 0, -speed, { damage: 2, r: 6 }); }
        if (pw >= 5) { mk(player.x - 18, player.y, -Math.sin(spread * 2.5) * speed, -Math.cos(spread * 2.5) * speed); mk(player.x + 18, player.y, Math.sin(spread * 2.5) * speed, -Math.cos(spread * 2.5) * speed); }
      }
      // 副机射击
      for (let i = 0; i < player.options; i++) {
        const a = (i / 2) * 0.8 + Math.PI / 2;
        const ox = player.x + Math.cos(a) * 26, oy = player.y + Math.sin(a) * 26;
        mk(ox, oy, 0, -speed * 0.85, { damage: 1, r: 3, color: '#9ab8ff' });
      }
    },
    /* 蓄力炮释放 */
    releaseCharge(player, chargeTime) {
      const bullets = Game._game.bullets;
      const particles = Game._game.particles;
      const power = Math.min(3, Math.floor(chargeTime / 0.5) + 1);
      const speed = 400;
      const b = bullets.obtain();
      b.x = player.x; b.y = player.y - 14;
      b.vx = 0; b.vy = -speed;
      b.r = 10 + power * 4; b.color = '#d8b8ff';
      b.shape = 'orb'; b.damage = 8 + power * 6;
      b.owner = 'player'; b.life = 3; b.pierce = 99; b.len = 24;
      b.grazed = false;
      FX.explosion(null, particles, player.x, player.y - 14, '#b388ff', 12, 1);
      Game.Utils.Shake.add(4);
    },
    /* 炸弹：清屏 + 伤害所有敌人 */
    detonateBomb(player) {
      const g = Game._game;
      // 清除所有敌方子弹
      g.bullets.forEach(b => { if (b.owner === 'enemy') { FX.explosion(null, g.particles, b.x, b.y, '#fff', 4, 0.5); g.bullets.release(b); } });
      // 对所有敌人造成伤害
      g.enemies.forEach(e => {
        if (e.hit(8)) {
          FX.explosion(null, g.particles, e.x, e.y, '#ffcc4d', 14, 1);
          g.score.onKill(e);
          g.enemies.release(e);
        }
      });
      // 对 Boss 造成大量伤害
      if (g.boss) {
        g.boss.hit(60);
        FX.explosion(null, g.particles, g.boss.x, g.boss.y, '#fff', 30, 2);
      }
      Game.Utils.Shake.add(20);
    },
  };

  /* 敌机死亡掉落：金币 + 功能道具 */
  function dropPowerUp(e) {
    const g = Game._game;
    if (!g) return;
    const isElite = e.kind === 'elite' || e.kind === 'eliteShooter';
    // 金币：精英掉 3 枚，防御兵 1 枚，其他 35% 概率 1 枚
    const coinCount = isElite ? 3 : (e.kind === 'defender' ? 1 : (Math.random() < 0.35 ? 1 : 0));
    for (let i = 0; i < coinCount; i++) {
      g.spawnPowerUp(e.x + math.rand(-10, 10), e.y + math.rand(-10, 10), 'coin');
    }
    // 功能道具
    if (Math.random() < e.dropChance) {
      const type = e.dropType || math.pick(['P', 'O', 'B', 'E', 'S', 'H']);
      g.spawnPowerUp(e.x, e.y - 8, type);
    }
  }

  /* ============ 碰撞系统 ============ */
  const Collision = {
    // 玩家子弹 vs 敌人 / Boss
    checkPlayerBullets(playerBullets, enemies, boss, particles, score, onBossPart) {
      playerBullets.forEach(b => {
        if (b.owner !== 'player') return;
        if (boss && boss.alive && !boss.entering) {
          // 主体碰撞
          if (math.dist(b.x, b.y, boss.x, boss.y) < boss.radius) {
            const dmg = boss.weakOpen ? b.damage * 3 : b.damage;
            boss.hit(dmg);
            if (b.pierce > 0) { b.pierce--; }
            else { FX.explosion(null, particles, b.x, b.y, b.color, 3, 0.4); playerBullets.release(b); }
            return;
          }
          // 炮台碰撞
          if (boss.turrets && boss.tryHitTurret(b.x, b.y, 1)) {
            FX.explosion(null, particles, b.x, b.y, '#ffcc4d', 5, 0.5);
            if (b.pierce > 0) b.pierce--; else playerBullets.release(b);
            return;
          }
        }
        enemies.forEach(e => {
          if (math.dist(b.x, b.y, e.x, e.y) < e.radius + b.r) {
            if (e.hit(b.damage)) {
              FX.explosion(null, particles, e.x, e.y, e.glow || '#ff4d4d', 10, 1);
              score.onKill(e);
              Audio.play('explode');
              dropPowerUp(e);
              enemies.release(e);
            } else {
              FX.explosion(null, particles, b.x, b.y, b.color, 3, 0.4);
              Audio.play('hit');
            }
            if (b.pierce > 0) b.pierce--; else playerBullets.release(b);
          }
        });
      });
    },
    // 敌人子弹 vs 玩家 + 擦弹
    checkEnemyBullets(bullets, player, particles, score, shake) {
      if (!player.alive) return;
      bullets.forEach(b => {
        if (b.owner !== 'enemy') return;
        const d = math.dist(b.x, b.y, player.x, player.y);
        // 擦弹
        if (!b.grazed && d < b.r + 14 && d > player.radius + b.r) {
          b.grazed = true;
          score.onGraze();
          FX.explosion(null, particles, b.x, b.y, '#fff', 3, 0.4);
          Audio.play('graze');
        }
        // 命中
        if (d < player.radius + b.r) {
          if (player.hit(b.damage)) {
            FX.explosion(null, particles, player.x, player.y, '#ff3366', 16, 1.2);
            shake.add(8);
          }
          bullets.release(b);
        }
      });
    },
    // 敌机 vs 玩家（撞击）
    checkEnemyBody(enemies, player, particles, score, shake) {
      if (!player.alive) return;
      enemies.forEach(e => {
        if (math.dist(e.x, e.y, player.x, player.y) < e.radius + player.radius) {
          if (player.hit(1)) {
            FX.explosion(null, particles, player.x, player.y, '#ff3366', 16, 1.2);
            shake.add(8);
          }
          // 敌机也受伤
          if (e.hit(2)) {
            FX.explosion(null, particles, e.x, e.y, e.glow, 10, 1);
            score.onKill(e);
            dropPowerUp(e);
            enemies.release(e);
          }
        }
      });
      // Boss 撞击
      const boss = Game._game.boss;
      if (boss && boss.alive && !boss.entering) {
        if (math.dist(boss.x, boss.y, player.x, player.y) < boss.radius + player.radius) {
          if (player.hit(1)) { FX.explosion(null, particles, player.x, player.y, '#ff3366', 16, 1.2); shake.add(8); }
        }
      }
    },
    // 道具 vs 玩家
    checkPowerUps(powerups, player, score, onPickup) {
      powerups.forEach(p => {
        if (math.dist(p.x, p.y, player.x, player.y) < p.r + player.radius + 6) {
          onPickup(p);
          powerups.release(p);
        }
      });
    },
  };

  /* ============ 计分系统 ============ */
  class ScoreSystem {
    constructor() { this.reset(); }
    reset() {
      this.score = 0; this.combo = 0; this.comboTimer = 0;
      this.maxCombo = 0; this.grazeCount = 0; this.killCount = 0;
      this.bossDamage = 0;
    }
    onKill(e) {
      this.killCount++;
      this.combo++;
      this.comboTimer = 5;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      const mul = this.comboMul();
      this.score += Math.floor(e.score * mul);
    }
    onGraze() {
      this.grazeCount++;
      this.score += 50;
      this.comboTimer = 5;
    }
    onPowerUp(type) {
      this.score += 200;
    }
    onPhase() {
      this.score += 5000;
    }
    comboMul() {
      if (this.combo < 5) return 1;
      if (this.combo < 15) return 2;
      if (this.combo < 30) return 4;
      if (this.combo < 60) return 6;
      return 8;
    }
    update(dt) {
      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 0;
      }
    }
    grade() {
      if (this.score >= 200000) return 'S';
      if (this.score >= 120000) return 'A';
      if (this.score >= 60000) return 'B';
      if (this.score >= 20000) return 'C';
      return 'D';
    }
  }

  Game.Weapons = Weapons;
  Game.Collision = Collision;
  Game.ScoreSystem = ScoreSystem;
})(window);
