/* ===== main.js =====
 * 游戏主类：游戏循环、状态机、关卡推进、Boss 触发
 */
(function (global) {
  'use strict';
  const Game = global.Game = global.Game || {};
  const { math, Input, ObjectPool, GridHash, Shake, Storage } = Game.Utils;
  const { Assets, Audio, Patterns, FX, Weapons, Collision, UI } = Game;
  const { Particle, Bullet, PowerUp, Player, Enemy, Boss } = Game;
  const Data = Game.Data;

  class GameMain {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.W = 480; this.H = 720; // 逻辑分辨率
      this.state = 'MENU';
      this.mode = 'story';
      this.pendingMode = null;
      this.difficulty = 'normal';
      this.chapterIndex = 0;
      this.chapterName = '';

      // 对象池
      this.bullets = new ObjectPool(() => new Bullet(), b => b.reset());
      this.enemies = new ObjectPool(() => new Enemy(), e => e.reset());
      this.powerups = new ObjectPool(() => new PowerUp(), p => p.reset());
      this.particles = new ObjectPool(() => new Particle(), p => p.reset());

      this.player = null;
      this.boss = null;
      this.score = new Game.ScoreSystem();
      this._coinsPicked = 0; // 本局拾取的金币数

      // 关卡
      this.stageTimer = 0;
      this.stageEvents = [];
      this.eventIdx = 0;
      this.bossSpawned = false;
      this.bossKey = null;
      this.stageIntroTimer = 0;
      this.endlessSpawnTimer = 0;

      // 时间
      this.lastTime = 0;
      this.accumulator = 0;
      this.STEP = 1 / 60;
      this.renderT = 0;

      this.save = Storage.load();
      Game._game = this;
      Game._w = this.W;
    }

    init() {
      this.resize();
      window.addEventListener('resize', () => this.resize());
      Input.init(this.canvas);
      // 应用存档中的自定义按键绑定
      Input.setBindings(this.save.keys);
      Assets.initStars(this.W, this.H);
      Audio.init();
      UI.init(this);

      // 暂停键（自定义 pause 绑定 / 默认 Esc）
      window.addEventListener('keydown', (e) => {
        const pauseCode = Input.bindings.pause || 'Escape';
        if (e.code === pauseCode || e.code === 'KeyP') {
          if (this.state === 'PLAYING') this.pause();
          else if (this.state === 'PAUSED') this.resume();
        }
      });

      requestAnimationFrame((t) => this.loop(t));
    }

    /* ---------- 皮肤/背景获取 ---------- */
    getEquippedSkin() {
      const id = this.save.skinEquipped || 'default';
      return Game.Data.skins.find(s => s.id === id) || Game.Data.skins[0];
    }
    /* 背景主题：默认 blue 时使用章节主题，否则用玩家装备的背景 */
    getEquippedBgTheme(chapterTheme) {
      const id = this.save.bgEquipped || 'blue';
      if (id === 'blue') return chapterTheme || 'blue';
      const bg = Game.Data.backgrounds.find(b => b.id === id);
      return bg ? bg.theme : (chapterTheme || 'blue');
    }

    resize() {
      // 自适应：保持竖屏比例，铺满高度
      const wrap = document.getElementById('game-wrap');
      const ww = wrap.clientWidth, wh = wrap.clientHeight;
      const ratio = this.W / this.H;
      let w, h;
      if (ww / wh > ratio) { h = wh; w = h * ratio; }
      else { w = ww; h = w / ratio; }
      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';
      this.canvas.width = this.W;
      this.canvas.height = this.H;
      // 移动端显示触屏按钮
      const tc = document.getElementById('touch-controls');
      if ('ontouchstart' in window) tc.classList.remove('hidden');
    }

    /* ---------- 状态切换 ---------- */
    setState(s) { this.state = s; }

    /* ---------- 开始模式 ---------- */
    startMode(mode, diff) {
      this.mode = mode;
      this.difficulty = diff;
      if (mode === 'story') {
        UI.updateChapterMenu();
      } else if (mode === 'endless') {
        this.chapterIndex = -1;
        this.chapterName = '无尽模式';
        this.beginStage();
      } else if (mode === 'bossrush') {
        this.chapterIndex = -2;
        this.chapterName = 'Boss Rush';
        this.beginBossRush();
      }
    }
    startChapter(chapterId) {
      // chapterId 是章节的 id（1-5），转换为数组索引
      const idx = Data.chapters.findIndex(c => c.id === chapterId);
      if (idx < 0) { this.beginStage(); return; }
      this.chapterIndex = idx;
      this.beginStage();
    }

    beginStage() {
      UI.hideAll();
      const diff = Data.difficulties[this.difficulty];
      const up = this.save.upgrades;
      this.player = new Player({
        x: this.W / 2, y: this.H - 100,
        weaponLevel: 1 + (up.weapon || 0),
        armor: up.armor || 0,
        options: up.option || 0,
        bombs: 3,
      });
      this.player.hp = this.player.maxHp = diff.playerHp + (up.armor || 0);
      this.player.power = diff.startPower + (up.weapon || 0);
      this.player.power = Math.min(this.player.power, 5);
      // 应用装备的皮肤
      this.player.skin = this.getEquippedSkin();
      this._coinsPicked = 0;

      this.bullets.releaseAll();
      this.enemies.releaseAll();
      this.powerups.releaseAll();
      this.particles.releaseAll();
      this.boss = null;
      this.score.reset();
      this.stageTimer = 0;
      this.eventIdx = 0;
      this.bossSpawned = false;
      this.bossKey = null;
      this.stageIntroTimer = 2.5;

      let chapterTheme = 'blue';
      if (this.chapterIndex >= 0) {
        const ch = Data.chapters[this.chapterIndex];
        this.chapterName = ch.name;
        this.stageEvents = ch.events;
        this.bossKey = ch.bossKey;
        this.bossAt = ch.bossAt;
        chapterTheme = ch.theme;
      } else {
        // 无尽
        this.stageEvents = [];
        this.endlessSpawnTimer = 0;
        chapterTheme = 'blue';
        this.bossAt = 999999;
        this._lastEndlessBoss = -1;
      }
      // 应用背景（玩家装备非默认时覆盖章节主题）
      this.theme = this.getEquippedBgTheme(chapterTheme);
      this.setState('PLAYING');
    }

    beginBossRush() {
      UI.hideAll();
      const diff = Data.difficulties[this.difficulty];
      const up = this.save.upgrades;
      this.player = new Player({
        x: this.W / 2, y: this.H - 100,
        weaponLevel: 5, armor: up.armor || 0, options: 2, bombs: 5,
      });
      this.player.hp = this.player.maxHp = diff.playerHp + 2 + (up.armor || 0);
      this.player.power = 5;
      // 应用装备的皮肤
      this.player.skin = this.getEquippedSkin();
      this._coinsPicked = 0;
      this.bullets.releaseAll();
      this.enemies.releaseAll();
      this.powerups.releaseAll();
      this.particles.releaseAll();
      this.boss = null;
      this.score.reset();
      this.stageTimer = 0;
      this.stageIntroTimer = 2;
      // Boss Rush 默认 blood 主题，可被玩家装备覆盖
      this.theme = this.getEquippedBgTheme('blood');
      this.bossRushQueue = ['scout', 'twin', 'mage', 'fortress', 'final', 'void'];
      this.bossRushIdx = 0;
      this.spawnNextBossRush();
      this.setState('PLAYING');
    }

    spawnNextBossRush() {
      if (this.bossRushIdx >= this.bossRushQueue.length) { this.gameOver(true); return; }
      const key = this.bossRushQueue[this.bossRushIdx];
      this.spawnBoss(key);
      this.bossRushIdx++;
    }

    /* ---------- 生成 ---------- */
    spawnEnemy(type, x, y, player) {
      const cfg = Data.enemyTemplates[type];
      if (!cfg) return;
      const e = this.enemies.obtain();
      const diff = Data.difficulties[this.difficulty];
      e.setup(cfg, x !== undefined ? x : math.rand(60, this.W - 60), y !== undefined ? y : -30, player || this.player, diff);
      return e;
    }

    spawnBoss(key) {
      const cfg = Data.bossTemplates[key];
      if (!cfg) return;
      this.boss = new Boss();
      const diff = Data.difficulties[this.difficulty];
      this.boss.setup(cfg, this.W / 2, -80, this.player, diff);
      this.bossKey = key;
      UI.showBossWarning();
      this.bossSpawned = true;
    }

    spawnPowerUp(x, y, type) {
      const p = this.powerups.obtain();
      p.x = x; p.y = y; p.type = type; p.vx = 0; p.vy = 60;
    }

    /* ---------- 拾取 ---------- */
    pickup(p) {
      const pl = this.player;
      switch (p.type) {
        case 'coin':
          this._coinsPicked = (this._coinsPicked || 0) + 1;
          this.score.score += 50;
          Audio.play('pickup');
          break;
        case 'P': pl.power = Math.min(5, pl.power + 1); Audio.play('powerup'); break;
        case 'O': pl.options = Math.min(2, pl.options + 1); Audio.play('powerup'); break;
        case 'B': pl.bombs = Math.min(pl.maxBombs, pl.bombs + 1); Audio.play('powerup'); break;
        case 'E': pl.energy = pl.maxEnergy; Audio.play('powerup'); break;
        case 'S': pl.shield = Math.min(3, pl.shield + 1); Audio.play('powerup'); break;
        case 'H': pl.hp = Math.min(pl.maxHp, pl.hp + 1); Audio.play('powerup'); break;
        case 'F': pl.power = 5; Audio.play('powerup'); break;
        case 'star': this.score.score += 500; Audio.play('pickup'); break;
        default: Audio.play('pickup'); break;
      }
      if (p.type !== 'coin') this.score.onPowerUp(p.type);
    }

    /* ---------- 主循环 ---------- */
    loop(timestamp) {
      if (!this.lastTime) this.lastTime = timestamp;
      let dt = (timestamp - this.lastTime) / 1000;
      this.lastTime = timestamp;
      if (dt > 0.1) dt = 0.1; // 防止卡顿大跳

      if (this.state === 'PLAYING') {
        this.accumulator += dt;
        while (this.accumulator >= this.STEP) {
          this.update(this.STEP);
          this.accumulator -= this.STEP;
        }
      } else {
        // 即使非 PLAYING 也更新背景星空
        this.renderT += dt;
      }
      this.render();
      Input.clearFrame();
      requestAnimationFrame((t) => this.loop(t));
    }

    /* ---------- 更新 ---------- */
    update(dt) {
      this.renderT += dt;
      this.stageTimer += dt;
      if (this.stageIntroTimer > 0) this.stageIntroTimer -= dt;

      // 玩家
      if (this.player) {
        this.player.update(dt, Input, this.W, this.H, Weapons);
        if (!this.player.alive) { this.gameOver(false); return; }
      }

      // 关卡推进
      this.updateStage(dt);

      // Boss
      if (this.boss) {
        const alive = this.boss.update(dt, this.player, this.bullets, (type, x, y) => this.spawnEnemy(type, x, y));
        if (!this.boss.alive) {
          this.onBossDefeated();
        }
      }

      // 敌机
      this.enemies.forEach(e => {
        const alive = e.update(dt, this.player, this.bullets);
        if (!alive || e.isOffscreen(this.W, this.H)) {
          this.enemies.release(e);
        }
      });

      // 子弹
      this.bullets.forEach(b => {
        if (!b.update(dt, this.player) || b.isOffscreen(this.W, this.H)) {
          this.bullets.release(b);
        }
      });

      // 道具
      this.powerups.forEach(p => {
        if (!p.update(dt, this.player) || p.isOffscreen(this.H)) {
          this.powerups.release(p);
        }
      });

      // 粒子
      this.particles.forEach(p => {
        if (!p.update(dt)) this.particles.release(p);
      });

      // 碰撞
      Collision.checkPlayerBullets(this.bullets, this.enemies, this.boss, this.particles, this.score);
      Collision.checkEnemyBullets(this.bullets, this.player, this.particles, this.score, Shake);
      Collision.checkEnemyBody(this.enemies, this.player, this.particles, this.score, Shake);
      Collision.checkPowerUps(this.powerups, this.player, this.score, p => this.pickup(p));

      // 计分
      this.score.update(dt);
      Shake.update();
    }

    updateStage(dt) {
      if (this.mode === 'endless') {
        this.endlessSpawnTimer -= dt;
        if (this.endlessSpawnTimer <= 0) {
          const evs = Data.generateEndlessWave(this.stageTimer, this.W);
          evs.forEach(ev => this.spawnEnemy(ev.type, ev.x, ev.y));
          this.endlessSpawnTimer = math.rand(1.2, 2.2) * Math.max(0.4, 1 - this.stageTimer / 180);
          // 无尽模式每 60s 一个小 Boss
          if (Math.floor(this.stageTimer / 60) > this._lastEndlessBoss && this.stageTimer > 30) {
            this._lastEndlessBoss = Math.floor(this.stageTimer / 60);
            const keys = ['scout', 'twin', 'mage', 'fortress'];
            this.spawnBoss(keys[this._lastEndlessBoss % keys.length]);
          }
        }
        return;
      }
      if (this.mode === 'bossrush') return;

      // 剧情：按事件时间轴生成
      while (this.eventIdx < this.stageEvents.length && this.stageEvents[this.eventIdx].t <= this.stageTimer) {
        const ev = this.stageEvents[this.eventIdx];
        const e = this.spawnEnemy(ev.type, ev.x, ev.y);
        if (e && ev.vx) { e.vx = ev.vx; }
        this.eventIdx++;
      }
      // 触发 Boss
      if (!this.bossSpawned && this.stageTimer >= this.bossAt && this.enemies.active.length === 0) {
        this.spawnBoss(this.bossKey);
      }
    }

    onBossDefeated() {
      const defeatedBoss = this.boss;
      if (!defeatedBoss) return;
      Audio.play('bigExplode');
      Shake.add(24);
      // 大爆炸特效（用闭包引用，避免 this.boss 置空后失效）
      for (let i = 0; i < 6; i++) {
        setTimeout(() => {
          FX.explosion(null, this.particles,
            defeatedBoss.x + math.rand(-40, 40), defeatedBoss.y + math.rand(-40, 40),
            '#ffcc4d', 24, 1.5);
          Shake.add(10);
          Audio.play('explode');
        }, i * 150);
      }
      this.score.score += defeatedBoss.score;
      // 掉落功能道具
      const drops = ['P', 'O', 'B', 'E', 'S', 'H'];
      drops.forEach((t, i) => {
        this.spawnPowerUp(defeatedBoss.x + (i - 2) * 24, defeatedBoss.y, t);
      });
      // Boss 额外掉落金币（8 枚）
      for (let i = 0; i < 8; i++) {
        this.spawnPowerUp(defeatedBoss.x + math.rand(-50, 50), defeatedBoss.y + math.rand(-20, 20), 'coin');
      }

      const wasFinal = this.bossKey === 'final' || this.bossKey === 'void';
      this.boss = null;

      setTimeout(() => {
        if (this.mode === 'bossrush') {
          if (this.bossRushIdx >= this.bossRushQueue.length) this.gameOver(true);
          else this.spawnNextBossRush();
        } else if (this.mode === 'endless') {
          // 无尽模式 Boss 击杀后继续
        } else {
          // 剧情通关
          this.gameOver(true, wasFinal);
        }
      }, 1500);
    }

    /* ---------- 结束 ---------- */
    gameOver(win, finalWin) {
      this.setState('GAME_OVER');
      Audio.play(win ? 'clear' : 'gameOver');
      // 存档：金币 = 关卡拾取 + 得分折算
      const save = Storage.load();
      const earnedCoins = Math.floor(this.score.score / 100) + (this._coinsPicked || 0);
      save.coins += earnedCoins;
      if (this.score.score > save.highScore) save.highScore = this.score.score;
      if (this.mode === 'endless' && this.score.score > save.endlessBest) save.endlessBest = this.score.score;
      if (win && this.mode === 'story') {
        // 按当前难度独立记录章节进度（progress 存储章节 id，1-5）
        const diff = this.difficulty;
        if (!Array.isArray(save.progress[diff])) save.progress[diff] = [1];
        const nextIdx = this.chapterIndex + 1;
        if (nextIdx < Data.chapters.length) {
          const nextId = Data.chapters[nextIdx].id;
          if (save.progress[diff].indexOf(nextId) < 0) {
            save.progress[diff].push(nextId);
          }
        }
        // 通关最终章解锁 Boss Rush
        if (finalWin && !save.bossRushUnlocked) save.bossRushUnlocked = true;
      }
      Storage.save(save);
      this.save = save;
      UI.showResult(win, this);
    }

    /* ---------- 控制 ---------- */
    pause() {
      if (this.state !== 'PLAYING') return;
      this.setState('PAUSED');
      UI.show('pause-menu');
    }
    resume() {
      if (this.state !== 'PAUSED') return;
      UI.hide('pause-menu');
      this.setState('PLAYING');
      this.lastTime = performance.now();
    }
    restart() {
      UI.hideAll();
      if (this.mode === 'bossrush') this.beginBossRush();
      else if (this.mode === 'endless') { this.chapterIndex = -1; this.beginStage(); }
      else this.beginStage();
    }
    nextStage() {
      UI.hideAll();
      this.chapterIndex++;
      if (this.chapterIndex >= Data.chapters.length) { this.quitToMenu(); return; }
      this.beginStage();
    }
    quitToMenu() {
      UI.hideAll();
      this.setState('MENU');
      this.boss = null;
      this.player = null;
      this.bullets.releaseAll();
      this.enemies.releaseAll();
      this.powerups.releaseAll();
      this.particles.releaseAll();
      UI.updateMenuHint();
      UI.show('main-menu');
    }

    /* ---------- 渲染 ---------- */
    render() {
      const ctx = this.ctx;
      const W = this.W, H = this.H;
      ctx.save();
      // 屏幕震动
      ctx.translate(Shake.x, Shake.y);

      // 背景
      Assets.drawBackground(ctx, W, H, 1 / 60, this.theme || 'blue');

      if (this.state === 'PLAYING' || this.state === 'PAUSED' || this.state === 'GAME_OVER') {
        // 道具
        this.powerups.forEach(p => p.draw(ctx, this.renderT * 1000));
        // 敌机
        this.enemies.forEach(e => e.draw(ctx, this.renderT * 1000));
        // Boss
        if (this.boss) this.boss.draw(ctx, this.renderT * 1000);
        // 玩家
        if (this.player && this.player.alive) {
          this.player.draw(ctx, this.renderT);
          this.player.drawOptions(ctx, this.renderT);
        }
        // 子弹
        this.bullets.forEach(b => b.draw(ctx));
        // 粒子
        this.particles.forEach(p => p.draw(ctx));

        // HUD
        if (this.state !== 'GAME_OVER') UI.drawHUD(ctx, this, this.renderT);
      }

      ctx.restore();

      // 暂停遮罩文字（菜单已 DOM 显示，这里不重复）
    }
  }

  /* 启动 */
  function boot() {
    const game = new GameMain();
    game.init();
    Game.instance = game;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
