/* ===== ui.js =====
 * UI 层：HUD 绘制 + DOM 菜单管理 + 结算界面 + 商店 + 自定义按键
 */
(function (global) {
  'use strict';
  const Game = global.Game = global.Game || {};
  const { math } = Game.Utils;

  const UI = {
    game: null,
    screens: {},
    _shopSkinPreviewT: 0,
    _shopBgPreviewT: 0,
    _keyListener: null, // { action, btn } 当前正在监听的按键
    /* 初始化，绑定按钮 */
    init(game) {
      this.game = game;
      const ids = ['main-menu', 'difficulty-menu', 'chapter-menu', 'shop-menu',
        'help-menu', 'keybind-menu', 'pause-menu', 'result-menu', 'loading'];
      ids.forEach(id => { this.screens[id] = document.getElementById(id); });

      // 按钮事件代理（导航按钮 + 章节项）
      document.body.addEventListener('click', (e) => {
        const tab = e.target.closest('.tab');
        if (tab) { this.switchShopTab(tab.dataset.tab); Game.Audio.play('select'); return; }
        const keyBtn = e.target.closest('.key-btn');
        if (keyBtn) { Game.Audio.play('select'); this.startKeyListening(keyBtn, keyBtn.dataset.action); return; }
        const itemAction = e.target.closest('.item-action');
        if (itemAction) {
          Game.Audio.play('select');
          this.onShopItemAction(itemAction.dataset.shopType, itemAction.dataset.shopId, itemAction.dataset.shopAct);
          return;
        }
        const btn = e.target.closest('.btn, .chapter-item');
        if (!btn) return;
        const chapter = btn.dataset.chapter;
        if (chapter) { Game.Audio.resume(); Game.Audio.play('select'); this.game.startChapter(parseInt(chapter, 10)); return; }
        const action = btn.dataset.action;
        const diff = btn.dataset.diff;
        Game.Audio.resume();
        Game.Audio.play('select');
        if (action) this.onAction(action);
        else if (diff) this.game.startMode(this.game.pendingMode, diff);
      });

      // 商店 Tab 初始化
      this.initShopTabs();

      this.updateMenuHint();
      this.hide('loading');
      this.show('main-menu');

      // 触屏按钮绑定
      this.bindTouchControls();

      // 自定义按键监听器（全局，仅当 _keyListener 激活时拦截）
      window.addEventListener('keydown', (e) => this.handleKeyBinding(e));
    },
    bindTouchControls() {
      const Input = Game.Utils.Input;
      const tb = document.getElementById('touch-bomb');
      const tf = document.getElementById('touch-focus');
      if (tb) {
        tb.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          Input.pressed[Input.bindings.bomb] = true;
        });
      }
      if (tf) {
        let downTime = 0;
        const onDown = (e) => {
          e.preventDefault();
          downTime = performance.now();
          Input.keys['Charge'] = true;
        };
        const onUp = (e) => {
          if (e) e.preventDefault();
          // 短按 = 切换形态；长按 = 蓄力（已通过 Charge 键处理）
          if (downTime && performance.now() - downTime < 220) {
            Input.pressed[Input.bindings.morph] = true;
          }
          Input.keys['Charge'] = false;
          downTime = 0;
        };
        tf.addEventListener('pointerdown', onDown);
        tf.addEventListener('pointerup', onUp);
        tf.addEventListener('pointerleave', onUp);
        tf.addEventListener('pointercancel', onUp);
      }
    },
    show(id) { this.screens[id] && this.screens[id].classList.remove('hidden'); },
    hide(id) { this.screens[id] && this.screens[id].classList.add('hidden'); },
    hideAll() { Object.values(this.screens).forEach(s => s && s.classList.add('hidden')); },
    onAction(action) {
      switch (action) {
        case 'story': this.game.pendingMode = 'story'; this.show('difficulty-menu'); this.hide('main-menu'); break;
        case 'endless': this.game.pendingMode = 'endless'; this.show('difficulty-menu'); this.hide('main-menu'); break;
        case 'bossrush':
          if (!this.game.save.bossRushUnlocked) { this.flashHint('需通关剧情最终章解锁'); return; }
          this.game.pendingMode = 'bossrush'; this.show('difficulty-menu'); this.hide('main-menu'); break;
        case 'shop': this.openShop(); this.hide('main-menu'); break;
        case 'help': this.show('help-menu'); this.hide('main-menu'); break;
        case 'keybind': this.updateKeybindMenu(); this.hide('help-menu'); this.show('keybind-menu'); break;
        case 'back-menu': this.hideAll(); this.show('main-menu'); this.updateMenuHint(); break;
        case 'back-help': this.hide('keybind-menu'); this.show('help-menu'); break;
        case 'back-diff': this.hide('chapter-menu'); this.show('difficulty-menu'); break;
        case 'resume': this.game.resume(); break;
        case 'restart': this.game.restart(); break;
        case 'next': this.game.nextStage(); break;
        case 'quit-menu': this.game.quitToMenu(); break;
      }
    },
    /* 闪烁提示（用于解锁/金币不足等） */
    flashHint(text) {
      const el = document.getElementById('menu-hint');
      if (!el) return;
      const old = el.textContent;
      el.textContent = text;
      el.style.color = '#ff3366';
      setTimeout(() => { el.textContent = old; el.style.color = ''; }, 1600);
    },
    updateMenuHint() {
      const save = Game.Utils.Storage.load();
      const hint = document.getElementById('menu-hint');
      if (hint) hint.textContent = `最高分：${save.highScore}  |  金币：${save.coins}  |  无尽：${save.endlessBest}`;
    },
    /* 章节选择列表（选完难度后，按当前难度独立进度） */
    updateChapterMenu() {
      const save = Game.Utils.Storage.load();
      const diff = this.game.difficulty;
      const unlocked = save.progress[diff] || [1];
      const list = document.getElementById('chapter-list');
      list.innerHTML = '';
      Game.Data.chapters.forEach(ch => {
        const div = document.createElement('div');
        const isUnlocked = unlocked.indexOf(ch.id) >= 0;
        div.className = 'chapter-item' + (isUnlocked ? '' : ' locked');
        div.dataset.chapter = ch.id;
        div.innerHTML = `<span>${ch.name}</span><span class="lock">${isUnlocked ? '▶' : '🔒'}</span>`;
        if (!isUnlocked) { div.style.pointerEvents = 'none'; }
        list.appendChild(div);
      });
      // 标题显示当前难度
      const titleEl = this.screens['chapter-menu'] && this.screens['chapter-menu'].querySelector('.title.small');
      if (titleEl) titleEl.textContent = `章节选择 · ${Game.Data.difficulties[diff].name}`;
      this.hide('difficulty-menu');
      this.show('chapter-menu');
    },

    /* ============ 商店 ============ */
    initShopTabs() {
      // 初始激活 upgrade Tab
      const tabs = document.querySelectorAll('#shop-menu .tab');
      const contents = document.querySelectorAll('#shop-menu .tab-content');
      tabs.forEach(t => t.classList.remove('active'));
      contents.forEach(c => c.classList.add('hidden'));
      const firstTab = document.querySelector('#shop-menu .tab[data-tab="upgrade"]');
      const firstContent = document.getElementById('shop-upgrade');
      if (firstTab) firstTab.classList.add('active');
      if (firstContent) firstContent.classList.remove('hidden');
    },
    switchShopTab(tabId) {
      const tabs = document.querySelectorAll('#shop-menu .tab');
      tabs.forEach(t => t.classList.toggle('active', t.dataset.tab === tabId));
      document.querySelectorAll('#shop-menu .tab-content').forEach(c => {
        c.classList.toggle('hidden', c.id !== 'shop-' + tabId);
      });
    },
    openShop() {
      this.initShopTabs();
      this.updateShopAll();
      this.show('shop-menu');
      // 启动预览动画循环
      if (!this._shopRafRunning) {
        this._shopRafRunning = true;
        const loop = () => {
          this._shopRafRunning = !!this.screens['shop-menu'] && !this.screens['shop-menu'].classList.contains('hidden');
          if (this._shopRafRunning) {
            this._shopSkinPreviewT += 16;
            this._shopBgPreviewT += 16;
            this.renderShopPreviews();
            requestAnimationFrame(loop);
          }
        };
        requestAnimationFrame(loop);
      }
    },
    updateShopAll() {
      this.updateShopUpgrade();
      this.updateShopSkins();
      this.updateShopBackgrounds();
      this.updateShopCoinDisplay();
    },
    updateShopCoinDisplay() {
      const save = Game.Utils.Storage.load();
      const el = document.getElementById('coin-display');
      if (el) el.textContent = save.coins;
    },
    /* 装备升级 Tab */
    updateShopUpgrade() {
      const save = Game.Utils.Storage.load();
      const list = document.getElementById('shop-upgrade');
      if (!list) return;
      list.innerHTML = '';
      const items = [
        { key: 'weapon', name: '主武器', max: 4, cost: lv => 200 + lv * 200, desc: '初始火力等级 +1' },
        { key: 'armor', name: '护甲', max: 3, cost: lv => 300 + lv * 300, desc: '最大生命 +1' },
        { key: 'option', name: '副机', max: 2, cost: lv => 500 + lv * 400, desc: '初始副机数 +1' },
      ];
      items.forEach(it => {
        const lv = save.upgrades[it.key] || 0;
        const maxed = lv >= it.max;
        const cost = maxed ? 0 : it.cost(lv);
        const can = !maxed && save.coins >= cost;
        const div = document.createElement('div');
        div.className = 'shop-item upgrade-item';
        div.innerHTML = `
          <div class="item-info" style="flex:1">
            <div class="row"><span class="item-name">${it.name}</span><span class="lv">Lv.${lv}/${it.max}</span></div>
            <div class="bar"><i style="width:${(lv / it.max) * 100}%"></i></div>
            <div class="row"><span class="item-desc">${it.desc}</span><span class="cost">${maxed ? '已满级' : '💰 ' + cost}</span></div>
          </div>
        `;
        const action = document.createElement('button');
        action.className = 'item-action';
        action.dataset.shopType = 'upgrade';
        action.dataset.shopId = it.key;
        if (maxed) {
          action.textContent = '满级';
          action.disabled = true;
        } else {
          action.dataset.shopAct = 'buy';
          action.textContent = can ? '升级' : '不足';
          if (!can) action.disabled = true;
        }
        div.appendChild(action);
        list.appendChild(div);
      });
    },
    /* 皮肤 Tab（带 Canvas 预览） */
    updateShopSkins() {
      const save = Game.Utils.Storage.load();
      const list = document.getElementById('shop-skin');
      if (!list) return;
      list.innerHTML = '';
      Game.Data.skins.forEach(skin => {
        const owned = save.skinsOwned.indexOf(skin.id) >= 0;
        const equipped = save.skinEquipped === skin.id;
        const div = document.createElement('div');
        div.className = 'shop-item' + (owned ? ' owned' : '') + (equipped ? ' equipped' : '');
        div.innerHTML = `
          <canvas class="item-preview skin-preview" width="44" height="44" data-skin="${skin.id}"></canvas>
          <div class="item-info">
            <div class="item-name">${skin.name}</div>
            <div class="item-desc">${skin.desc}</div>
          </div>
        `;
        const action = document.createElement('button');
        action.className = 'item-action';
        action.dataset.shopType = 'skin';
        action.dataset.shopId = skin.id;
        if (equipped) {
          action.textContent = '已装备';
          action.classList.add('equipped-btn');
          action.disabled = true;
        } else if (owned) {
          action.dataset.shopAct = 'equip';
          action.textContent = '装备';
          action.classList.add('owned-btn');
        } else {
          action.dataset.shopAct = 'buy';
          action.textContent = save.coins >= skin.price ? `💰 ${skin.price}` : `${skin.price}`;
          if (save.coins < skin.price) action.disabled = true;
        }
        div.appendChild(action);
        list.appendChild(div);
      });
    },
    /* 背景图 Tab */
    updateShopBackgrounds() {
      const save = Game.Utils.Storage.load();
      const list = document.getElementById('shop-bg');
      if (!list) return;
      list.innerHTML = '';
      Game.Data.backgrounds.forEach(bg => {
        const owned = save.bgOwned.indexOf(bg.id) >= 0;
        const equipped = save.bgEquipped === bg.id;
        const div = document.createElement('div');
        div.className = 'shop-item' + (owned ? ' owned' : '') + (equipped ? ' equipped' : '');
        div.innerHTML = `
          <canvas class="bg-preview" width="56" height="36" data-bg="${bg.id}"></canvas>
          <div class="item-info">
            <div class="item-name">${bg.name}</div>
            <div class="item-desc">${bg.desc}</div>
          </div>
        `;
        const action = document.createElement('button');
        action.className = 'item-action';
        action.dataset.shopType = 'bg';
        action.dataset.shopId = bg.id;
        if (equipped) {
          action.textContent = '已装备';
          action.classList.add('equipped-btn');
          action.disabled = true;
        } else if (owned) {
          action.dataset.shopAct = 'equip';
          action.textContent = '装备';
          action.classList.add('owned-btn');
        } else {
          action.dataset.shopAct = 'buy';
          action.textContent = save.coins >= bg.price ? `💰 ${bg.price}` : `${bg.price}`;
          if (save.coins < bg.price) action.disabled = true;
        }
        div.appendChild(action);
        list.appendChild(div);
      });
    },
    /* 渲染商店 Canvas 预览（皮肤 + 背景） */
    renderShopPreviews() {
      // 皮肤预览
      const skinCanvases = document.querySelectorAll('#shop-skin .skin-preview');
      const tSkin = this._shopSkinPreviewT;
      skinCanvases.forEach(c => {
        const skinId = c.dataset.skin;
        const skin = Game.Data.skins.find(s => s.id === skinId);
        if (!skin) return;
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.save();
        ctx.translate(c.width / 2, c.height / 2);
        ctx.scale(0.85, 0.85);
        Game.Assets.drawPlayer(ctx, 0, 0, false, 0, tSkin, skin);
        ctx.restore();
      });
      // 背景预览（迷你版）
      const bgCanvases = document.querySelectorAll('#shop-bg .bg-preview');
      bgCanvases.forEach(c => {
        const bgId = c.dataset.bg;
        const bg = Game.Data.backgrounds.find(b => b.id === bgId);
        if (!bg) return;
        const ctx = c.getContext('2d');
        // 用 drawBackground 画一帧（dt 给 0 避免星星滚动变化太剧烈；用临时星星）
        if (!c._stars) {
          const stars = [[], [], []];
          for (let i = 0; i < 8; i++) stars[0].push({ x: math.rand(0, c.width), y: math.rand(0, c.height), r: 0.6, s: 18 });
          for (let i = 0; i < 6; i++) stars[1].push({ x: math.rand(0, c.width), y: math.rand(0, c.height), r: 1.1, s: 42 });
          for (let i = 0; i < 3; i++) stars[2].push({ x: math.rand(0, c.width), y: math.rand(0, c.height), r: 1.7, s: 80 });
          c._stars = stars;
        }
        // 临时保存全局 stars，借用 drawBackground
        const savedStars = Game.Assets.stars;
        Game.Assets.stars = c._stars;
        Game.Assets.drawBackground(ctx, c.width, c.height, 1 / 60, bg.theme);
        Game.Assets.stars = savedStars;
      });
    },
    /* 商店项点击处理 */
    onShopItemAction(type, id, act) {
      const save = Game.Utils.Storage.load();
      if (type === 'upgrade') {
        const items = { weapon: { max: 4, cost: lv => 200 + lv * 200 }, armor: { max: 3, cost: lv => 300 + lv * 300 }, option: { max: 2, cost: lv => 500 + lv * 400 } };
        const it = items[id];
        if (!it) return;
        const lv = save.upgrades[id] || 0;
        if (lv >= it.max) return;
        const cost = it.cost(lv);
        if (save.coins < cost) { this.flashHint('金币不足'); return; }
        save.coins -= cost;
        save.upgrades[id] = lv + 1;
        Game.Utils.Storage.save(save);
        Game.Audio.play('powerup');
      } else if (type === 'skin') {
        const skin = Game.Data.skins.find(s => s.id === id);
        if (!skin) return;
        if (save.skinsOwned.indexOf(id) >= 0) {
          save.skinEquipped = id;
          Game.Utils.Storage.save(save);
          Game.Audio.play('select');
        } else {
          if (save.coins < skin.price) { this.flashHint('金币不足'); return; }
          save.coins -= skin.price;
          save.skinsOwned.push(id);
          save.skinEquipped = id;
          Game.Utils.Storage.save(save);
          Game.Audio.play('powerup');
        }
      } else if (type === 'bg') {
        const bg = Game.Data.backgrounds.find(b => b.id === id);
        if (!bg) return;
        if (save.bgOwned.indexOf(id) >= 0) {
          save.bgEquipped = id;
          Game.Utils.Storage.save(save);
          Game.Audio.play('select');
        } else {
          if (save.coins < bg.price) { this.flashHint('金币不足'); return; }
          save.coins -= bg.price;
          save.bgOwned.push(id);
          save.bgEquipped = id;
          Game.Utils.Storage.save(save);
          Game.Audio.play('powerup');
        }
      }
      // 同步游戏实例的存档引用，确保 beginStage 能读到最新装备
      if (this.game) this.game.save = save;
      this.updateShopAll();
    },

    /* ============ 自定义按键 ============ */
    updateKeybindMenu() {
      const save = Game.Utils.Storage.load();
      const list = document.getElementById('keybind-list');
      if (!list) return;
      list.innerHTML = '';
      const actions = [
        { action: 'up', label: '上移' }, { action: 'down', label: '下移' },
        { action: 'left', label: '左移' }, { action: 'right', label: '右移' },
        { action: 'morph', label: '形态切换' }, { action: 'charge', label: '蓄力炮' },
        { action: 'bomb', label: '炸弹' }, { action: 'pause', label: '暂停' },
      ];
      actions.forEach(({ action, label }) => {
        const code = save.keys[action] || Game.Data.defaultKeys[action];
        const item = document.createElement('div');
        item.className = 'keybind-item';
        item.innerHTML = `
          <span class="label">${label}</span>
          <span class="key-btn" data-action="${action}">${this.formatKey(code)}</span>
        `;
        list.appendChild(item);
      });
      const hint = document.getElementById('keybind-hint');
      if (hint) hint.textContent = '点击右侧按钮后按下你想绑定的键（Esc 取消）';
    },
    /* 开始监听按键 */
    startKeyListening(btn, action) {
      // 清除其他监听状态
      document.querySelectorAll('.key-btn.listening').forEach(b => b.classList.remove('listening'));
      if (!action) return;
      btn.classList.add('listening');
      btn.textContent = '按键中...';
      this._keyListener = { action, btn };
    },
    /* 处理按键绑定（仅当 _keyListener 激活） */
    handleKeyBinding(e) {
      if (!this._keyListener) return;
      e.preventDefault();
      e.stopPropagation();
      const { action, btn } = this._keyListener;
      // Esc 取消
      if (e.code === 'Escape') {
        btn.classList.remove('listening');
        const save = Game.Utils.Storage.load();
        const code = save.keys[action] || Game.Data.defaultKeys[action];
        btn.textContent = this.formatKey(code);
        this._keyListener = null;
        return;
      }
      // 检查冲突：是否已被其他动作绑定
      const save = Game.Utils.Storage.load();
      for (const k in save.keys) {
        if (k !== action && save.keys[k] === e.code) {
          this.flashHint(`按键已被「${this.actionLabel(k)}」占用`);
          btn.classList.remove('listening');
          const oldCode = save.keys[action] || Game.Data.defaultKeys[action];
          btn.textContent = this.formatKey(oldCode);
          this._keyListener = null;
          return;
        }
      }
      save.keys[action] = e.code;
      Game.Utils.Storage.save(save);
      btn.textContent = this.formatKey(e.code);
      btn.classList.remove('listening');
      this._keyListener = null;
      Game.Audio.play('select');
      // 同步到 Input 运行时
      Game.Utils.Input.setBindings(save.keys);
    },
    actionLabel(action) {
      const map = { up: '上移', down: '下移', left: '左移', right: '右移',
        morph: '形态切换', charge: '蓄力炮', bomb: '炸弹', pause: '暂停' };
      return map[action] || action;
    },
    /* 格式化键码为可读名称 */
    formatKey(code) {
      if (!code) return '—';
      const map = {
        ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
        Space: '空格', ShiftLeft: '左Shift', ShiftRight: '右Shift',
        ControlLeft: '左Ctrl', ControlRight: '右Ctrl',
        AltLeft: '左Alt', AltRight: '右Alt',
        Enter: '回车', Escape: 'Esc', Tab: 'Tab', Backspace: '退格',
      };
      if (map[code]) return map[code];
      // KeyX / Digit1 等
      if (code.startsWith('Key')) return code.slice(3);
      if (code.startsWith('Digit')) return code.slice(5);
      if (code.startsWith('Numpad')) return 'Num' + code.slice(6);
      return code;
    },

    /* 显示结算 */
    showResult(win, game) {
      this.hideAll();
      this.show('result-menu');
      document.getElementById('result-title').textContent = win ? '关卡通过' : '游戏结束';
      const grade = game.score.grade();
      const gradeColor = { S: '#ffd700', A: '#4dff88', B: '#4dc3ff', C: '#ffcc4d', D: '#ff4d4d' }[grade];
      const stats = document.getElementById('result-stats');
      stats.innerHTML = `
        <div class="grade" style="color:${gradeColor}">评级 ${grade}</div>
        <div>得分：${game.score.score}</div>
        <div>击杀：${game.score.killCount}</div>
        <div>最高连击：${game.score.maxCombo} (${game.score.comboMul()}x)</div>
        <div>擦弹：${game.score.grazeCount}</div>
        <div style="color:#ffcc4d">获得金币：${Math.floor(game.score.score / 100) + (game._coinsPicked || 0)}</div>
      `;
      const nextBtn = document.getElementById('next-btn');
      if (win && game.mode === 'story' && game.chapterIndex < Game.Data.chapters.length - 1) {
        nextBtn.style.display = '';
      } else { nextBtn.style.display = 'none'; }
    },
    /* Boss 出场警告 */
    bossWarningTimer: 0,
    showBossWarning() { this.bossWarningTimer = 2.2; Game.Audio.play('bossWarn'); },

    /* ============ HUD 绘制（canvas 上） ============ */
    drawHUD(ctx, game, t) {
      const p = game.player;
      const W = game.W;
      // 左上：HP + 护盾 + 火力
      this.drawBar(ctx, 16, 16, 140, 10, p.hp / p.maxHp, '#ff3366', 'HP ' + p.hp + '/' + p.maxHp);
      if (p.shield > 0) {
        ctx.fillStyle = '#4dc3ff';
        ctx.font = '12px sans-serif';
        ctx.fillText('护盾 x' + p.shield, 16, 44);
      }
      // 火力等级
      ctx.fillStyle = '#ffcc4d';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('火力 Lv.' + p.power, 16, 60);
      // 副机
      ctx.fillStyle = '#9ab8ff';
      ctx.fillText('副机 x' + p.options, 16, 76);

      // 右上：分数 + 连击
      ctx.textAlign = 'right';
      ctx.fillStyle = '#c8eaff';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(game.score.score.toString().padStart(6, '0'), W - 16, 28);
      if (game.score.combo > 1) {
        const mul = game.score.comboMul();
        ctx.fillStyle = mul >= 4 ? '#ffd700' : '#ffcc4d';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(game.score.combo + ' COMBO  x' + mul, W - 16, 50);
        // 连击倒计时条
        this.drawBar(ctx, W - 116, 56, 100, 4, game.score.comboTimer / 5, '#ffcc4d', null, true);
      }

      // 左下：炸弹 + 能量 + 金币
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ff4d4d';
      ctx.font = '14px sans-serif';
      ctx.fillText('💣 x' + p.bombs, 16, game.H - 30);
      // 能量条
      ctx.fillStyle = '#8aa';
      ctx.font = '11px sans-serif';
      ctx.fillText('能量', 16, game.H - 50);
      this.drawBar(ctx, 16, game.H - 46, 120, 6, p.energy / p.maxEnergy, p.charging ? '#ff3366' : '#b388ff', null, true);
      // 本局金币计数
      ctx.fillStyle = '#ffd700';
      ctx.font = '12px sans-serif';
      ctx.fillText('¥ ' + (game._coinsPicked || 0), 16, game.H - 64);

      // 形态指示
      ctx.textAlign = 'right';
      ctx.fillStyle = p.focus ? '#d8b8ff' : '#7df0ff';
      ctx.font = '12px sans-serif';
      ctx.fillText(p.focus ? '集束 FOCUS' : '宽束 WIDE', W - 16, game.H - 30);

      // Boss 血条
      if (game.boss && game.boss.alive && !game.boss.entering) {
        const bw = W - 80;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(40, 78, bw, 12);
        const ratio = game.boss.hp / game.boss.maxHp;
        const grad = ctx.createLinearGradient(40, 0, 40 + bw, 0);
        grad.addColorStop(0, '#ff3366'); grad.addColorStop(1, '#b388ff');
        ctx.fillStyle = grad;
        ctx.fillRect(40, 78, bw * ratio, 12);
        ctx.strokeStyle = '#ff6688';
        ctx.lineWidth = 1;
        ctx.strokeRect(40, 78, bw, 12);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText('BOSS  阶段 ' + game.boss.phase + '/' + game.boss.maxPhase, W / 2, 88);
        if (game.boss.weakOpen) {
          ctx.fillStyle = '#ff3366';
          ctx.font = 'bold 12px sans-serif';
          ctx.fillText('⚠ 弱点开启', W / 2, 104);
        }
      }

      // Boss 警告
      if (this.bossWarningTimer > 0) {
        this.bossWarningTimer -= 1 / 60;
        const flash = Math.floor(this.bossWarningTimer * 8) % 2 === 0;
        ctx.save();
        ctx.fillStyle = flash ? 'rgba(255,51,102,0.25)' : 'rgba(0,0,0,0.3)';
        ctx.fillRect(0, game.H / 2 - 50, W, 100);
        ctx.fillStyle = flash ? '#ff3366' : '#fff';
        ctx.font = 'bold 40px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⚠ WARNING ⚠', W / 2, game.H / 2);
        ctx.font = '16px sans-serif';
        ctx.fillText('BOSS 接近中', W / 2, game.H / 2 + 28);
        ctx.restore();
      }

      // 章节标题（开场）
      if (game.stageIntroTimer > 0) {
        const a = Math.min(1, game.stageIntroTimer);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = '#00f0ff';
        ctx.font = 'bold 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(game.chapterName || '', W / 2, game.H / 2);
        ctx.restore();
      }
    },
    /* 进度条 */
    drawBar(ctx, x, y, w, h, ratio, color, label, noText) {
      ratio = math.clamp(ratio, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w * ratio, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, w, h);
      if (label && !noText) {
        ctx.fillStyle = '#fff';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(label, x, y - 2);
      }
    },
  };

  Game.UI = UI;
})(window);
