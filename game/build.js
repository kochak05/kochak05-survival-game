// build.js — crafting: a hut, a campfire and a torch.
//
// Gathering alone does not keep the survivor alive at night. Wood and
// stone become a hut to sleep in, a campfire whose light holds the wolves
// off, and a torch to carry the light along. Every build spends real
// resources, so each one is a choice.

(function () {
  'use strict';
  window.PB = window.PB || {};
  var PB = window.PB;

  var HUT_COST = { wood: 5 };
  var CAMPFIRE_COST = { wood: 3, stone: 2 };
  var TORCH_COST = { wood: 2 };
  var CAMPFIRE_LIGHT_RADIUS = 175;
  var HUT_SAFE_RADIUS = 70;

  function createStructures() {
    return { huts: [], campfires: [] };
  }

  function canAfford(inventory, cost) {
    for (var key in cost) {
      if ((inventory[key] || 0) < cost[key]) return false;
    }
    return true;
  }

  function pay(inventory, cost) {
    for (var key in cost) inventory[key] -= cost[key];
  }

  function spotIsFree(world, nodes, structures, x, y) {
    if (PB.groundAt(world, x, y) !== 3) return false;
    for (var i = 0; i < nodes.length; i++) {
      var dx = nodes[i].x - x;
      var dy = nodes[i].y - y;
      if (dx * dx + dy * dy < 55 * 55) return false;
    }
    for (var j = 0; j < structures.huts.length; j++) {
      var hx = structures.huts[j].x - x;
      var hy = structures.huts[j].y - y;
      if (hx * hx + hy * hy < 80 * 80) return false;
    }
    for (var k = 0; k < structures.campfires.length; k++) {
      var cx = structures.campfires[k].x - x;
      var cy = structures.campfires[k].y - y;
      if (cx * cx + cy * cy < 70 * 70) return false;
    }
    return true;
  }

  // Returns a message for the HUD, or null when the build cannot happen.
  function tryBuildHut(world, nodes, structures, inventory, player) {
    if (!canAfford(inventory, HUT_COST)) return 'Butuh 5 kayu untuk gubuk';
    if (!spotIsFree(world, nodes, structures, player.x, player.y + 30)) return 'Tidak bisa membangun di sini';
    pay(inventory, HUT_COST);
    structures.huts.push({ x: player.x, y: player.y + 30 });
    return 'Gubuk dibangun! Tidur di dalamnya aman dari serigala';
  }

  function tryBuildCampfire(world, nodes, structures, inventory, player) {
    if (!canAfford(inventory, CAMPFIRE_COST)) return 'Butuh 3 kayu + 2 batu untuk api unggun';
    if (!spotIsFree(world, nodes, structures, player.x, player.y + 30)) return 'Tidak bisa membangun di sini';
    pay(inventory, CAMPFIRE_COST);
    structures.campfires.push({ x: player.x, y: player.y + 30 });
    return 'Api unggun menyala! Cahayanya mengusir serigala';
  }

  function tryCraftTorch(inventory, player) {
    if (player.hasTorch) return 'Obor sudah di tanganmu';
    if (!canAfford(inventory, TORCH_COST)) return 'Butuh 2 kayu untuk obor';
    pay(inventory, TORCH_COST);
    player.hasTorch = true;
    return 'Obor dibuat! Cahayanya melindungimu di malam hari';
  }

  // Every circle of light on the island, in screen space, for the night
  // layer and for the wolves to respect.
  function lightSources(world, structures, player, camera) {
    var lights = [];
    var torchR = PB.playerTorchRadius(player, world);
    if (torchR > 0) lights.push({ x: player.x - camera.x, y: player.y - camera.y, r: torchR });
    for (var i = 0; i < structures.campfires.length; i++) {
      var c = structures.campfires[i];
      lights.push({ x: c.x - camera.x, y: c.y - camera.y, r: CAMPFIRE_LIGHT_RADIUS });
    }
    return lights;
  }

  // The nearest light's radius around a point, in world space; 0 outside.
  function lightRadiusAt(world, structures, player, x, y) {
    var best = 0;
    var torchR = PB.playerTorchRadius(player, world);
    if (torchR > 0) {
      var dx = x - player.x;
      var dy = y - player.y;
      if (dx * dx + dy * dy < torchR * torchR) best = Math.max(best, torchR);
    }
    for (var i = 0; i < structures.campfires.length; i++) {
      var c = structures.campfires[i];
      var cx = x - c.x;
      var cy = y - c.y;
      if (cx * cx + cy * cy < CAMPFIRE_LIGHT_RADIUS * CAMPFIRE_LIGHT_RADIUS) {
        best = Math.max(best, CAMPFIRE_LIGHT_RADIUS);
      }
    }
    return best;
  }

  function isInsideHut(structures, x, y) {
    for (var i = 0; i < structures.huts.length; i++) {
      var h = structures.huts[i];
      var dx = x - h.x;
      var dy = y - h.y;
      if (dx * dx + dy * dy < HUT_SAFE_RADIUS * HUT_SAFE_RADIUS) return true;
    }
    return false;
  }

  function drawStructures(ctx, structures, camera, tick) {
    for (var i = 0; i < structures.huts.length; i++) {
      var h = structures.huts[i];
      var x = h.x - camera.x;
      var y = h.y - camera.y;
      ctx.fillStyle = '#8a6b3f';
      ctx.fillRect(x - 26, y - 8, 52, 30);
      ctx.fillStyle = '#6b4e2e';
      ctx.beginPath();
      ctx.moveTo(x - 32, y - 8);
      ctx.lineTo(x, y - 34);
      ctx.lineTo(x + 32, y - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3a2a18';
      ctx.fillRect(x - 8, y + 6, 16, 16);
    }
    for (var j = 0; j < structures.campfires.length; j++) {
      var c = structures.campfires[j];
      var cx = c.x - camera.x;
      var cy = c.y - camera.y;
      var flick = Math.sin(tick * 0.02 + j * 2) * 2;
      ctx.fillStyle = '#8d9299';
      ctx.beginPath();
      ctx.arc(cx - 12, cy + 8, 5, 0, Math.PI * 2);
      ctx.arc(cx + 12, cy + 8, 5, 0, Math.PI * 2);
      ctx.arc(cx, cy + 12, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy + 6);
      ctx.quadraticCurveTo(cx - 4, cy - 16 - flick, cx, cy - 8);
      ctx.quadraticCurveTo(cx + 4, cy - 16 - flick, cx + 9, cy + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff7b24';
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  PB.createStructures = createStructures;
  PB.tryBuildHut = tryBuildHut;
  PB.tryBuildCampfire = tryBuildCampfire;
  PB.tryCraftTorch = tryCraftTorch;
  PB.lightSources = lightSources;
  PB.lightRadiusAt = lightRadiusAt;
  PB.isInsideHut = isInsideHut;
  PB.drawStructures = drawStructures;
  PB.HUT_COST = HUT_COST;
  PB.CAMPFIRE_COST = CAMPFIRE_COST;
  PB.TORCH_COST = TORCH_COST;
})();
