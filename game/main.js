// main.js — Pulau Bertahan's loop: input, camera, day and night.
//
// This file starts the game, reads the keyboard and mouse, moves the
// camera after the survivor and calls each system in turn: the clock,
// the player, the wolves, the drops and the HUD. Nothing here draws the
// island itself; every system owns its own drawing.

(function () {
  'use strict';
  window.PB = window.PB || {};
  var PB = window.PB;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var WIDTH = 960;
  var HEIGHT = 600;

  // Tiny beeps from the Web Audio oscillator: no sound files, no network.
  var audio = null;
  function beep(freq, dur, type) {
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      var o = audio.createOscillator();
      var g = audio.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.12, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
      o.connect(g);
      g.connect(audio.destination);
      o.start();
      o.stop(audio.currentTime + dur);
    } catch (e) {
      // Sound is garnish: a browser without audio still plays the game.
    }
  }

  function newGameState() {
    var world = PB.createWorld();
    return {
      world: world,
      player: PB.createPlayer(world),
      nodes: PB.createResourceNodes(world),
      structures: PB.createStructures(),
      pack: PB.createWolfPack(),
      inventory: PB.createInventory(),
      floats: PB.createFloatTexts(),
      camera: { x: 0, y: 0 },
      mode: 'menu',
      paused: false,
      hint: '',
      stats: { gathered: 0, built: 0, wolvesDown: 0, eaten: 0 },
      lastTime: 0,
    };
  }

  var state = newGameState();
  var keys = {};

  function resetGame() {
    state = newGameState();
    state.mode = 'playing';
  }

  function updateCamera() {
    var p = state.player;
    state.camera.x = Math.max(0, Math.min(PB.WORLD_WIDTH - WIDTH, p.x - WIDTH / 2));
    state.camera.y = Math.max(0, Math.min(PB.WORLD_HEIGHT - HEIGHT, p.y - HEIGHT / 2));
  }

  function readInput() {
    return {
      left: !!(keys.ArrowLeft || keys.KeyA),
      right: !!(keys.ArrowRight || keys.KeyD),
      up: !!(keys.ArrowUp || keys.KeyW),
      down: !!(keys.ArrowDown || keys.KeyS),
    };
  }

  function refreshHint() {
    var p = state.player;
    var node = PB.nearestGatherable(state.nodes, p);
    if (node) {
      var name = node.kind === 'tree' ? 'pohon' : node.kind === 'bush' ? 'semak buah' : 'batu';
      state.hint = 'Tekan E untuk mengumpulkan ' + name;
      return;
    }
    if (state.pack.drops.length > 0) {
      state.hint = 'Daging tergeletak — berjalanlah ke arahnya';
      return;
    }
    if (PB.isNightAt(state.world)) {
      state.hint = 'Malam! Dekati api atau nyalakan obor (3), serang dengan Spasi';
      return;
    }
    state.hint = '';
  }

  function step(dt) {
    if (state.mode !== 'playing' || state.paused) return;
    var dawn = PB.advanceClock(state.world, dt);
    if (dawn) {
      PB.regrowAtDawn(state.nodes);
      PB.spawnFloatText(state.floats, {
        x: state.player.x, y: state.player.y - 40,
        text: 'Fajar hari ' + state.world.day, color: '#ffe9a8',
      });
    }
    PB.updatePlayer(state.player, state.world, readInput(), dt);
    var bite = PB.updateWolves(state.world, state.structures, state.player, state.pack, dt, state.world.day);
    if (bite) {
      PB.spawnFloatText(state.floats, bite);
      beep(140, 0.25, 'sawtooth');
    }
    var drop = PB.collectDrops(state.inventory, state.player, state.pack);
    if (drop) {
      PB.spawnFloatText(state.floats, drop);
      beep(520, 0.12, 'sine');
    }
    PB.updateFloats(state.floats, dt);
    updateCamera();
    refreshHint();
    if (state.player.health <= 0) {
      state.mode = 'over';
    }
  }

  function draw(tick) {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    if (state.mode === 'menu') {
      PB.drawWorld(ctx, state.world, { x: 320, y: 300 }, tick);
      PB.drawMenu(ctx);
      return;
    }
    PB.drawWorld(ctx, state.world, state.camera, tick);
    PB.drawResourceNodes(ctx, state.nodes, state.camera, tick);
    PB.drawStructures(ctx, state.structures, state.camera, tick);
    PB.drawWolves(ctx, state.pack, state.camera, tick);
    PB.drawPlayer(ctx, state.player, state.camera, tick);
    var lights = PB.lightSources(state.world, state.structures, state.player, state.camera);
    PB.drawNight(ctx, state.world, lights, WIDTH, HEIGHT);
    PB.drawFloats(ctx, state.floats, state.camera);
    PB.drawHud(ctx, state);
    if (state.mode === 'over') PB.drawGameOver(ctx, state);
    if (state.paused) {
      ctx.fillStyle = 'rgba(10, 18, 12, 0.6)';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 32px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('Jeda — tekan P untuk lanjut', WIDTH / 2, HEIGHT / 2);
      ctx.textAlign = 'left';
    }
  }

  function frame(now) {
    var dt = Math.min(0.05, (now - state.lastTime) / 1000 || 0.016);
    state.lastTime = now;
    step(dt);
    draw(now);
    requestAnimationFrame(frame);
  }

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys[e.code] = true;
    if (state.mode === 'menu' && (e.code === 'Enter' || e.code === 'Space')) {
      state.mode = 'playing';
      return;
    }
    if (state.mode === 'over' && e.code === 'KeyR') {
      resetGame();
      return;
    }
    if (state.mode !== 'playing') return;
    if (e.code === 'KeyP') {
      state.paused = !state.paused;
      return;
    }
    if (state.paused) return;
    var p = state.player;
    if (e.code === 'KeyE') {
      var got = PB.tryGather(state.nodes, state.inventory, p);
      if (got) {
        PB.spawnFloatText(state.floats, got);
        state.stats.gathered++;
        beep(660, 0.1, 'sine');
      }
    } else if (e.code === 'Digit1') {
      var hut = PB.tryBuildHut(state.world, state.nodes, state.structures, state.inventory, p);
      if (hut) {
        state.hint = hut;
        if (hut.indexOf('dibangun') >= 0) {
          state.stats.built++;
          beep(440, 0.15, 'triangle');
        }
      }
    } else if (e.code === 'Digit2') {
      var fire = PB.tryBuildCampfire(state.world, state.nodes, state.structures, state.inventory, p);
      if (fire) {
        state.hint = fire;
        if (fire.indexOf('menyala') >= 0) {
          state.stats.built++;
          beep(440, 0.15, 'triangle');
        }
      }
    } else if (e.code === 'Digit3') {
      var torch = PB.tryCraftTorch(state.inventory, p);
      if (torch) {
        state.hint = torch;
        beep(520, 0.15, 'triangle');
      }
    } else if (e.code === 'Space') {
      var hit = PB.spearAttack(p, state.pack);
      if (hit) {
        if (hit.kills > 0) {
          state.stats.wolvesDown += hit.kills;
          PB.spawnFloatText(state.floats, {
            x: p.x, y: p.y - 40,
            text: 'Serigala tumbang! +1 Daging', color: '#ffb08a',
          });
          beep(220, 0.2, 'square');
        } else {
          beep(330, 0.08, 'square');
        }
      }
    } else if (e.code === 'KeyF') {
      if (state.inventory.fruit > 0 && PB.eatFood(p, 'fruit')) {
        state.inventory.fruit -= 1;
        state.stats.eaten++;
        PB.spawnFloatText(state.floats, { x: p.x, y: p.y - 40, text: 'Makan buah +25', color: '#ff9db0' });
        beep(700, 0.1, 'sine');
      }
    } else if (e.code === 'KeyG') {
      if (state.inventory.meat > 0 && PB.eatFood(p, 'meat')) {
        state.inventory.meat -= 1;
        state.stats.eaten++;
        PB.spawnFloatText(state.floats, { x: p.x, y: p.y - 40, text: 'Makan daging +45', color: '#ffb08a' });
        beep(700, 0.1, 'sine');
      }
    }
  }

  function onKeyUp(e) {
    keys[e.code] = false;
  }

  function onMouse(e) {
    var rect = canvas.getBoundingClientRect();
    var mx = (e.clientX - rect.left) * (WIDTH / rect.width);
    var my = (e.clientY - rect.top) * (HEIGHT / rect.height);
    if (state.mode === 'menu') {
      state.mode = 'playing';
      return;
    }
    if (state.mode !== 'playing' || state.paused) return;
    state.player.moveTarget = {
      x: mx + state.camera.x,
      y: my + state.camera.y,
    };
  }

  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouse);
  updateCamera();
  requestAnimationFrame(frame);

  // Hooks for automated smoke tests: the live game never calls these.
  PB.__test = {
    getState: function () { return state; },
    reset: resetGame,
    step: step,
    keys: keys,
  };
})();
