// world.js — the island, its terrain and the day-night cycle.
//
// Pulau Bertahan's world is one island in the sea, generated once from a
// fixed seed so every playthrough starts on the same shore. The clock runs
// a full day in two minutes: morning, noon, dusk and night each change the
// light, and night is when the island stops being safe.

(function () {
  'use strict';
  window.PB = window.PB || {};
  var PB = window.PB;

  PB.WORLD_WIDTH = 1600;
  PB.WORLD_HEIGHT = 1200;
  PB.DAY_LENGTH_SECONDS = 120;

  // A small deterministic generator: the same seed grows the same island.
  function seededRandom(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t = t ^ (t + Math.imul(t ^ (t >>> 7), t | 61));
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // timeOfDay runs 0..1: 0.00 dawn, 0.25 noon, 0.50 dusk, 0.75 midnight.
  function createWorld() {
    var rand = seededRandom(20261201);
    var cx = PB.WORLD_WIDTH / 2;
    var cy = PB.WORLD_HEIGHT / 2;
    var rx = 720;
    var ry = 520;
    var speckles = [];
    for (var i = 0; i < 420; i++) {
      speckles.push({
        x: rand() * PB.WORLD_WIDTH,
        y: rand() * PB.WORLD_HEIGHT,
        r: 1 + rand() * 2.5,
        shade: rand(),
      });
    }
    return {
      centerX: cx,
      centerY: cy,
      radiusX: rx,
      radiusY: ry,
      day: 1,
      timeOfDay: 0.06,
      speckles: speckles,
      ground: null,
    };
  }

  function islandEdge(world, x, y) {
    var dx = (x - world.centerX) / world.radiusX;
    var dy = (y - world.centerY) / world.radiusY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // 0 = deep sea, 1 = shore, 2 = sand, 3 = grass.
  function groundAt(world, x, y) {
    var d = islandEdge(world, x, y);
    if (d > 1.12) return 0;
    if (d > 1.0) return 1;
    if (d > 0.88) return 2;
    return 3;
  }

  function isWaterAt(world, x, y) {
    return groundAt(world, x, y) === 0;
  }

  function isNightAt(world) {
    return world.timeOfDay >= 0.55 && world.timeOfDay < 0.97;
  }

  // 1 = full daylight, 0 = deepest night.
  function daylightAt(world) {
    var t = world.timeOfDay;
    if (t < 0.45) return 1;
    if (t < 0.55) return 1 - (t - 0.45) / 0.10;
    if (t < 0.97) return 0;
    return (t - 0.97) / 0.03;
  }

  function advanceClock(world, dt) {
    world.timeOfDay += dt / PB.DAY_LENGTH_SECONDS;
    if (world.timeOfDay >= 1) {
      // Wrapping past 1.0 is dawn: a new day begins.
      world.timeOfDay -= 1;
      world.day += 1;
      return true;
    }
    return false;
  }

  // Paint the island once onto an offscreen canvas: sea, shore, sand,
  // grass and speckles. The live loop only draws this image plus waves.
  function paintGround(world) {
    var off = document.createElement('canvas');
    off.width = PB.WORLD_WIDTH;
    off.height = PB.WORLD_HEIGHT;
    var g = off.getContext('2d');
    g.fillStyle = '#2e6f8e';
    g.fillRect(0, 0, PB.WORLD_WIDTH, PB.WORLD_HEIGHT);
    // Shallow shore ring.
    g.fillStyle = '#5fa8a0';
    g.beginPath();
    g.ellipse(world.centerX, world.centerY, world.radiusX * 1.12, world.radiusY * 1.12, 0, 0, Math.PI * 2);
    g.fill();
    // Sand ring.
    g.fillStyle = '#e0c98f';
    g.beginPath();
    g.ellipse(world.centerX, world.centerY, world.radiusX, world.radiusY, 0, 0, Math.PI * 2);
    g.fill();
    // Grass heart.
    g.fillStyle = '#6fae4e';
    g.beginPath();
    g.ellipse(world.centerX, world.centerY, world.radiusX * 0.88, world.radiusY * 0.88, 0, 0, Math.PI * 2);
    g.fill();
    // Grass speckles for texture.
    for (var i = 0; i < world.speckles.length; i++) {
      var s = world.speckles[i];
      if (groundAt(world, s.x, s.y) !== 3) continue;
      g.fillStyle = s.shade < 0.5 ? '#5d9c42' : '#82c25f';
      g.beginPath();
      g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      g.fill();
    }
    world.ground = off;
  }

  function drawWorld(ctx, world, camera, tick) {
    if (!world.ground) paintGround(world);
    ctx.drawImage(world.ground, -camera.x, -camera.y);
    // Slow waves lapping the shore.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (var w = 0; w < 3; w++) {
      ctx.beginPath();
      var base = 1.16 + w * 0.05 + Math.sin(tick * 0.0006 + w * 2.1) * 0.012;
      ctx.ellipse(
        world.centerX - camera.x, world.centerY - camera.y,
        world.radiusX * base, world.radiusY * base, 0, 0, Math.PI * 2,
      );
      ctx.stroke();
    }
  }

  // A night darkness layer with holes of light punched where the fires are.
  // The layer canvas is kept on the world and reused every frame.
  function drawNight(ctx, world, lights, width, height) {
    var dark = daylightAt(world);
    if (dark >= 1) return;
    var strength = (1 - dark) * 0.62;
    if (!world.nightLayer || world.nightLayer.width !== width || world.nightLayer.height !== height) {
      var layer = document.createElement('canvas');
      layer.width = width;
      layer.height = height;
      world.nightLayer = layer;
    }
    var g = world.nightLayer.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, width, height);
    g.fillStyle = 'rgba(8, 14, 42, ' + strength.toFixed(3) + ')';
    g.fillRect(0, 0, width, height);
    g.globalCompositeOperation = 'destination-out';
    for (var i = 0; i < lights.length; i++) {
      var L = lights[i];
      var grad = g.createRadialGradient(L.x, L.y, 10, L.x, L.y, L.r);
      grad.addColorStop(0, 'rgba(0,0,0,0.95)');
      grad.addColorStop(0.7, 'rgba(0,0,0,0.55)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(L.x, L.y, L.r, 0, Math.PI * 2);
      g.fill();
    }
    ctx.drawImage(world.nightLayer, 0, 0);
  }

  PB.createWorld = createWorld;
  PB.groundAt = groundAt;
  PB.isWaterAt = isWaterAt;
  PB.isNightAt = isNightAt;
  PB.daylightAt = daylightAt;
  PB.advanceClock = advanceClock;
  PB.drawWorld = drawWorld;
  PB.drawNight = drawNight;
})();
