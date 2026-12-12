/* ===== data.js =====
 * 游戏数据：敌机模板、Boss 模板、关卡脚本、难度配置
 */
(function (global) {
  'use strict';
  const Game = global.Game = global.Game || {};
  const { math } = Game.Utils;

  /* ---------- 敌机模板 ---------- */
  const enemyTemplates = {
    grunt: {
      kind: 'grunt', hp: 1, radius: 12, score: 100,
      vx: 0, vy: 90, moveType: 'down',
      dropChance: 0.05,
      glow: '#ff4d4d', stroke: '#ff8080', fill: 'rgba(255,77,77,0.35)',
    },
    gruntRow: { // 横排
      kind: 'grunt', hp: 1, radius: 12, score: 100,
      vx: 80, vy: 30, moveType: 'side',
      dropChance: 0.05,
      glow: '#ff4d4d', stroke: '#ff8080', fill: 'rgba(255,77,77,0.35)',
    },
    spreader: {
      kind: 'spreader', hp: 3, radius: 14, score: 200,
      vx: 0, vy: 60, moveType: 'sine',
      fireInterval: 1.8, fireDelay: 1.0, pattern: 'fan',
      patternArgs: { count: 3, speed: 150, spread: 0.6 },
      dropChance: 0.18, dropType: 'P',
      glow: '#ff8844', stroke: '#ffaa66', fill: 'rgba(255,136,68,0.35)',
    },
    chaser: {
      kind: 'chaser', hp: 2, radius: 12, score: 250,
      vx: 0, vy: 90, moveType: 'chase',
      fireInterval: 2.0, fireDelay: 0.6, pattern: 'single',
      patternArgs: { speed: 160 },
      dropChance: 0.15, dropType: 'S',
      glow: '#ff44aa', stroke: '#ff77cc', fill: 'rgba(255,68,170,0.35)',
    },
    defender: {
      kind: 'defender', hp: 5, radius: 14, score: 300,
      vx: 0, vy: 50, moveType: 'hover', moveArgs: { y: 130 },
      fireInterval: 1.4, fireDelay: 1.0, pattern: 'ring',
      patternArgs: { count: 10, speed: 120 },
      dropChance: 0.25, dropType: 'O',
      glow: '#44aaff', stroke: '#77ccff', fill: 'rgba(68,170,255,0.35)',
    },
    kamikaze: {
      kind: 'kamikaze', hp: 1, radius: 12, score: 150,
      vx: 0, vy: 120, moveType: 'dive',
      dropChance: 0.1, dropType: 'B',
      glow: '#ffaa00', stroke: '#ffcc44', fill: 'rgba(255,170,0,0.35)',
    },
    elite: {
      kind: 'elite', hp: 18, radius: 16, score: 800,
      vx: 0, vy: 70, moveType: 'hover', moveArgs: { y: 100 },
      fireInterval: 1.2, fireDelay: 1.0, pattern: 'spiral',
      patternArgs: { count: 5, speed: 140 },
      dropChance: 1.0, dropType: 'P',
      glow: '#aa44ff', stroke: '#cc77ff', fill: 'rgba(170,68,255,0.35)',
    },
    eliteShooter: {
      kind: 'elite', hp: 14, radius: 16, score: 700,
      vx: 0, vy: 60, moveType: 'hover', moveArgs: { y: 110 },
      fireInterval: 1.0, fireDelay: 0.8, pattern: 'aimFan',
      patternArgs: { count: 4, speed: 200, spread: 0.8 },
      dropChance: 1.0, dropType: 'O',
      glow: '#ff44aa', stroke: '#ff77cc', fill: 'rgba(255,68,170,0.35)',
    },
  };

  /* ---------- Boss 模板 ---------- */
  const bossTemplates = {
    // 第1章 侦察母舰
    scout: {
      kind: 'scout', hp: 600, radius: 46, score: 10000, maxPhase: 2,
      sides: 5, glow: '#4dc3ff', stroke: '#7fd8ff', fill: 'rgba(77,195,255,0.4)',
      turrets: false, fireInterval: 1.2,
    },
    // 第2章 双子战机
    twin: {
      kind: 'twin', hp: 900, radius: 48, score: 15000, maxPhase: 3,
      sides: 4, glow: '#ffcc4d', stroke: '#ffe088', fill: 'rgba(255,204,77,0.4)',
      turrets: false, fireInterval: 1.0,
    },
    // 第3章 暗能法师
    mage: {
      kind: 'mage', hp: 1200, radius: 50, score: 22000, maxPhase: 3,
      sides: 8, glow: '#aa44ff', stroke: '#cc88ff', fill: 'rgba(170,68,255,0.4)',
      turrets: false, fireInterval: 0.9,
    },
    // 第4章 钢铁要塞
    fortress: {
      kind: 'fortress', hp: 1600, radius: 56, score: 30000, maxPhase: 4,
      sides: 6, glow: '#ff8844', stroke: '#ffaa66', fill: 'rgba(255,136,68,0.4)',
      turrets: true, fireInterval: 1.0,
    },
    // 第5章 终焉之核（大 Boss）
    final: {
      kind: 'final', hp: 2400, radius: 52, score: 50000, maxPhase: 5,
      sides: 6, glow: '#b388ff', stroke: '#e0c8ff', fill: 'rgba(179,136,255,0.4)',
      turrets: true, fireInterval: 1.1,
    },
    // 隐藏 Boss
    void: {
      kind: 'final', hp: 3200, radius: 56, score: 80000, maxPhase: 5,
      sides: 7, glow: '#ff3366', stroke: '#ff6688', fill: 'rgba(255,51,102,0.4)',
      turrets: true, fireInterval: 0.8,
    },
  };

  /* ---------- 难度配置 ---------- */
  const difficulties = {
    easy:    { hpMul: 0.6, fireMul: 0.6, dropMul: 1.5, playerHp: 4, startPower: 2, name: '简单' },
    normal:  { hpMul: 1.0, fireMul: 1.0, dropMul: 1.0, playerHp: 3, startPower: 1, name: '普通' },
    hard:    { hpMul: 1.5, fireMul: 1.3, dropMul: 0.8, playerHp: 3, startPower: 1, name: '困难' },
    lunatic: { hpMul: 2.2, fireMul: 1.7, dropMul: 0.6, playerHp: 2, startPower: 1, name: '弹幕地狱' },
  };

  /* ---------- 关卡脚本 ----------
   * 每个章节包含一系列波次事件 { t: 时间, fn(spawn) }
   * spawn(type, x, y) 生成敌机
   * 最后触发 Boss
   */
  function makeWave(type, count, xStart, gap, y, vx) {
    const events = [];
    for (let i = 0; i < count; i++) {
      events.push({ t: i * gap, type, x: xStart + i * 60, y: y || -30, vx });
    }
    return events;
  }

  // 生成章节脚本：返回事件数组 + bossType + 时长
  const chapters = [
    { // 第1章 起航
      id: 1, name: '第一章 · 起航', theme: 'blue', bossKey: 'scout',
      events: [
        { t: 1, type: 'grunt', x: 120, y: -30 },
        { t: 1.5, type: 'grunt', x: 360, y: -30 },
        { t: 2, type: 'grunt', x: 240, y: -30 },
        { t: 4, type: 'gruntRow', x: 80, y: -30, vx: 80 },
        { t: 4.2, type: 'gruntRow', x: 380, y: -30, vx: -80 },
        { t: 7, type: 'spreader', x: 100, y: -30 },
        { t: 7.5, type: 'spreader', x: 380, y: -30 },
        { t: 10, type: 'grunt', x: 100, y: -30 },
        { t: 10.3, type: 'grunt', x: 180, y: -30 },
        { t: 10.6, type: 'grunt', x: 260, y: -30 },
        { t: 10.9, type: 'grunt', x: 340, y: -30 },
        { t: 13, type: 'chaser', x: 80, y: -30 },
        { t: 14, type: 'chaser', x: 400, y: -30 },
        { t: 16, type: 'spreader', x: 240, y: -30 },
        { t: 17, type: 'spreader', x: 120, y: -30 },
        { t: 17.5, type: 'spreader', x: 360, y: -30 },
        { t: 20, type: 'defender', x: 240, y: -30 },
        { t: 23, type: 'gruntRow', x: 60, y: -30, vx: 100 },
        { t: 23.3, type: 'gruntRow', x: 200, y: -30, vx: 100 },
        { t: 23.6, type: 'gruntRow', x: 340, y: -30, vx: 100 },
        { t: 26, type: 'elite', x: 240, y: -30 },
      ],
      bossAt: 30,
    },
    { // 第2章 深空
      id: 2, name: '第二章 · 深空', theme: 'purple', bossKey: 'twin',
      events: [
        { t: 1, type: 'spreader', x: 120, y: -30 },
        { t: 1, type: 'spreader', x: 360, y: -30 },
        { t: 3, type: 'chaser', x: 80, y: -30 },
        { t: 3.5, type: 'chaser', x: 240, y: -30 },
        { t: 4, type: 'chaser', x: 400, y: -30 },
        { t: 6, type: 'defender', x: 120, y: -30 },
        { t: 6.5, type: 'defender', x: 360, y: -30 },
        { t: 9, type: 'kamikaze', x: 100, y: -30 },
        { t: 9.4, type: 'kamikaze', x: 200, y: -30 },
        { t: 9.8, type: 'kamikaze', x: 300, y: -30 },
        { t: 10.2, type: 'kamikaze', x: 400, y: -30 },
        { t: 12, type: 'eliteShooter', x: 240, y: -30 },
        { t: 15, type: 'spreader', x: 100, y: -30 },
        { t: 15.3, type: 'spreader', x: 200, y: -30 },
        { t: 15.6, type: 'spreader', x: 300, y: -30 },
        { t: 15.9, type: 'spreader', x: 400, y: -30 },
        { t: 18, type: 'defender', x: 240, y: -30 },
        { t: 20, type: 'chaser', x: 80, y: -30 },
        { t: 20.5, type: 'chaser', x: 400, y: -30 },
        { t: 22, type: 'elite', x: 160, y: -30 },
        { t: 22.5, type: 'elite', x: 320, y: -30 },
        { t: 25, type: 'kamikaze', x: 120, y: -30 },
        { t: 25.4, type: 'kamikaze', x: 240, y: -30 },
        { t: 25.8, type: 'kamikaze', x: 360, y: -30 },
        { t: 27, type: 'eliteShooter', x: 240, y: -30 },
      ],
      bossAt: 31,
    },
    { // 第3章 异域
      id: 3, name: '第三章 · 异域', theme: 'green', bossKey: 'mage',
      events: [
        { t: 1, type: 'defender', x: 120, y: -30 },
        { t: 1, type: 'defender', x: 360, y: -30 },
        { t: 3, type: 'chaser', x: 80, y: -30 },
        { t: 3.3, type: 'chaser', x: 160, y: -30 },
        { t: 3.6, type: 'chaser', x: 320, y: -30 },
        { t: 3.9, type: 'chaser', x: 400, y: -30 },
        { t: 6, type: 'spreader', x: 100, y: -30 },
        { t: 6.4, type: 'spreader', x: 200, y: -30 },
        { t: 6.8, type: 'spreader', x: 300, y: -30 },
        { t: 7.2, type: 'spreader', x: 400, y: -30 },
        { t: 9, type: 'elite', x: 240, y: -30 },
        { t: 12, type: 'kamikaze', x: 80, y: -30 },
        { t: 12.3, type: 'kamikaze', x: 160, y: -30 },
        { t: 12.6, type: 'kamikaze', x: 240, y: -30 },
        { t: 12.9, type: 'kamikaze', x: 320, y: -30 },
        { t: 13.2, type: 'kamikaze', x: 400, y: -30 },
        { t: 15, type: 'defender', x: 120, y: -30 },
        { t: 15.5, type: 'defender', x: 360, y: -30 },
        { t: 17, type: 'eliteShooter', x: 240, y: -30 },
        { t: 19, type: 'chaser', x: 100, y: -30 },
        { t: 19.4, type: 'chaser', x: 200, y: -30 },
        { t: 19.8, type: 'chaser', x: 300, y: -30 },
        { t: 20.2, type: 'chaser', x: 400, y: -30 },
        { t: 22, type: 'spreader', x: 80, y: -30 },
        { t: 22.3, type: 'spreader', x: 160, y: -30 },
        { t: 22.6, type: 'spreader', x: 240, y: -30 },
        { t: 22.9, type: 'spreader', x: 320, y: -30 },
        { t: 23.2, type: 'spreader', x: 400, y: -30 },
        { t: 25, type: 'elite', x: 160, y: -30 },
        { t: 25.5, type: 'elite', x: 320, y: -30 },
        { t: 27, type: 'eliteShooter', x: 240, y: -30 },
        { t: 28, type: 'defender', x: 120, y: -30 },
        { t: 28.5, type: 'defender', x: 360, y: -30 },
      ],
      bossAt: 32,
    },
    { // 第4章 要塞
      id: 4, name: '第四章 · 要塞', theme: 'red', bossKey: 'fortress',
      events: [
        { t: 1, type: 'defender', x: 120, y: -30 },
        { t: 1, type: 'defender', x: 240, y: -30 },
        { t: 1, type: 'defender', x: 360, y: -30 },
        { t: 4, type: 'elite', x: 240, y: -30 },
        { t: 6, type: 'kamikaze', x: 100, y: -30 },
        { t: 6.3, type: 'kamikaze', x: 200, y: -30 },
        { t: 6.6, type: 'kamikaze', x: 300, y: -30 },
        { t: 6.9, type: 'kamikaze', x: 400, y: -30 },
        { t: 9, type: 'spreader', x: 80, y: -30 },
        { t: 9.2, type: 'spreader', x: 160, y: -30 },
        { t: 9.4, type: 'spreader', x: 240, y: -30 },
        { t: 9.6, type: 'spreader', x: 320, y: -30 },
        { t: 9.8, type: 'spreader', x: 400, y: -30 },
        { t: 12, type: 'eliteShooter', x: 120, y: -30 },
        { t: 12.5, type: 'eliteShooter', x: 360, y: -30 },
        { t: 15, type: 'chaser', x: 80, y: -30 },
        { t: 15.3, type: 'chaser', x: 160, y: -30 },
        { t: 15.6, type: 'chaser', x: 240, y: -30 },
        { t: 15.9, type: 'chaser', x: 320, y: -30 },
        { t: 16.2, type: 'chaser', x: 400, y: -30 },
        { t: 18, type: 'defender', x: 120, y: -30 },
        { t: 18, type: 'defender', x: 360, y: -30 },
        { t: 20, type: 'elite', x: 240, y: -30 },
        { t: 22, type: 'spreader', x: 100, y: -30 },
        { t: 22.3, type: 'kamikaze', x: 200, y: -30 },
        { t: 22.6, type: 'spreader', x: 300, y: -30 },
        { t: 22.9, type: 'kamikaze', x: 400, y: -30 },
        { t: 25, type: 'eliteShooter', x: 160, y: -30 },
        { t: 25.5, type: 'eliteShooter', x: 320, y: -30 },
        { t: 28, type: 'defender', x: 240, y: -30 },
        { t: 29, type: 'elite', x: 120, y: -30 },
        { t: 29.5, type: 'elite', x: 360, y: -30 },
      ],
      bossAt: 33,
    },
    { // 第5章 终焉
      id: 5, name: '第五章 · 终焉', theme: 'blood', bossKey: 'final',
      events: [
        { t: 1, type: 'eliteShooter', x: 120, y: -30 },
        { t: 1, type: 'eliteShooter', x: 360, y: -30 },
        { t: 4, type: 'defender', x: 80, y: -30 },
        { t: 4, type: 'defender', x: 240, y: -30 },
        { t: 4, type: 'defender', x: 400, y: -30 },
        { t: 7, type: 'kamikaze', x: 80, y: -30 },
        { t: 7.2, type: 'kamikaze', x: 160, y: -30 },
        { t: 7.4, type: 'kamikaze', x: 240, y: -30 },
        { t: 7.6, type: 'kamikaze', x: 320, y: -30 },
        { t: 7.8, type: 'kamikaze', x: 400, y: -30 },
        { t: 10, type: 'elite', x: 240, y: -30 },
        { t: 12, type: 'chaser', x: 80, y: -30 },
        { t: 12.3, type: 'chaser', x: 160, y: -30 },
        { t: 12.6, type: 'chaser', x: 240, y: -30 },
        { t: 12.9, type: 'chaser', x: 320, y: -30 },
        { t: 13.2, type: 'chaser', x: 400, y: -30 },
        { t: 15, type: 'spreader', x: 100, y: -30 },
        { t: 15.2, type: 'spreader', x: 200, y: -30 },
        { t: 15.4, type: 'spreader', x: 300, y: -30 },
        { t: 15.6, type: 'spreader', x: 400, y: -30 },
        { t: 18, type: 'eliteShooter', x: 120, y: -30 },
        { t: 18.5, type: 'eliteShooter', x: 360, y: -30 },
        { t: 21, type: 'defender', x: 240, y: -30 },
        { t: 23, type: 'elite', x: 160, y: -30 },
        { t: 23.5, type: 'elite', x: 320, y: -30 },
        { t: 26, type: 'kamikaze', x: 100, y: -30 },
        { t: 26.3, type: 'kamikaze', x: 200, y: -30 },
        { t: 26.6, type: 'kamikaze', x: 300, y: -30 },
        { t: 26.9, type: 'kamikaze', x: 400, y: -30 },
        { t: 29, type: 'defender', x: 120, y: -30 },
        { t: 29, type: 'defender', x: 360, y: -30 },
        { t: 31, type: 'elite', x: 240, y: -30 },
        { t: 32, type: 'eliteShooter', x: 120, y: -30 },
        { t: 32.5, type: 'eliteShooter', x: 360, y: -30 },
      ],
      bossAt: 36,
    },
  ];

  /* 无尽模式波次生成器 */
  function generateEndlessWave(time, w) {
    const intensity = Math.min(1, time / 120);
    const types = ['grunt', 'spreader', 'chaser', 'defender', 'kamikaze'];
    if (time > 30) types.push('elite', 'eliteShooter');
    const type = math.pick(types);
    const count = 1 + Math.floor(math.rand(0, 2 + intensity * 3));
    const events = [];
    for (let i = 0; i < count; i++) {
      events.push({ t: i * 0.4, type, x: math.rand(60, w - 60), y: -30 });
    }
    return events;
  }

  /* ---------- 皮肤库（程序化绘制配色 + 形状变体） ---------- */
  const skins = [
    { id: 'default', name: '青蓝先锋', desc: '默认机体·等离子青蓝', price: 0,
      colors: { body: '#00f0ff', stroke: '#7df0ff', fill: 'rgba(0,180,220,0.35)', flame: '#00f0ff', glow: '#00f0ff', core: '#fff' }, shape: 'arrow' },
    { id: 'crimson', name: '赤焰战神', desc: '炽热赤红·烈焰尾迹', price: 800,
      colors: { body: '#ff3366', stroke: '#ff7799', fill: 'rgba(255,51,102,0.4)', flame: '#ff6644', glow: '#ff3366', core: '#fff' }, shape: 'arrow' },
    { id: 'void', name: '虚空之影', desc: '暗紫能量·深渊核心', price: 1200,
      colors: { body: '#b388ff', stroke: '#d8b8ff', fill: 'rgba(140,90,255,0.4)', flame: '#b388ff', glow: '#b388ff', core: '#e0c8ff' }, shape: 'diamond' },
    { id: 'aurora', name: '极光幻翼', desc: '多彩极光·流光机翼', price: 1800,
      colors: { body: '#4dff88', stroke: '#aaffcc', fill: 'rgba(77,255,136,0.4)', flame: '#4dc3ff', glow: '#4dff88', core: '#fff' }, shape: 'wing' },
    { id: 'golden', name: '金辉圣骑', desc: '黄金铸体·圣光环绕', price: 2500,
      colors: { body: '#ffd700', stroke: '#fff0aa', fill: 'rgba(255,215,0,0.4)', flame: '#ffaa00', glow: '#ffd700', core: '#fff' }, shape: 'crown' },
    { id: 'phantom', name: '幻影忍者', desc: '幽黑夜刃·隐匿无形', price: 2200,
      colors: { body: '#6a8aff', stroke: '#9ab8ff', fill: 'rgba(40,60,120,0.5)', flame: '#335', glow: '#6a8aff', core: '#aee' }, shape: 'blade' },
    { id: 'jade', name: '翡翠游侠', desc: '翠绿玉质·生机盎然', price: 1500,
      colors: { body: '#00ffaa', stroke: '#88ffdd', fill: 'rgba(0,255,170,0.35)', flame: '#00ddaa', glow: '#00ffaa', core: '#fff' }, shape: 'arrow' },
    { id: 'neon', name: '霓虹魅影', desc: '霓虹粉紫·赛博朋克', price: 2000,
      colors: { body: '#ff44aa', stroke: '#ff88cc', fill: 'rgba(255,68,170,0.4)', flame: '#aa44ff', glow: '#ff44aa', core: '#fff' }, shape: 'wing' },
  ];

  /* ---------- 背景图库 ---------- */
  const backgrounds = [
    { id: 'blue', name: '深空起航', desc: '蓝紫深空·默认', price: 0, theme: 'blue' },
    { id: 'purple', name: '紫色星云', desc: '神秘紫色星云', price: 600, theme: 'purple' },
    { id: 'green', name: '翡翠异域', desc: '幽绿异域星空', price: 800, theme: 'green' },
    { id: 'red', name: '血色要塞', desc: '血红火光要塞', price: 1000, theme: 'red' },
    { id: 'nebula', name: '绚烂星云', desc: '多彩绚烂星云', price: 1500, theme: 'nebula' },
    { id: 'aurora', name: '极光天幕', desc: '极光流光天幕', price: 1800, theme: 'aurora' },
  ];

  /* ---------- 默认按键绑定 ---------- */
  const defaultKeys = {
    up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
    morph: 'ShiftLeft', charge: 'KeyX', bomb: 'Space', pause: 'Escape',
  };

  Game.Data = {
    enemyTemplates, bossTemplates, difficulties, chapters,
    generateEndlessWave, skins, backgrounds, defaultKeys,
  };
})(window);
