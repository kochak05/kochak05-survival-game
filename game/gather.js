// gather.js — the island's resources and the survivor's pack.
//
// Wood grows on palm trees, fruit hangs from bushes, stone sits in grey
// boulders. Gathering takes a moment and a node gives a few harvests
// before it is spent; at dawn the island grows new ones.

(function () {
  'use strict';
  window.PB = window.PB || {};
  var PB = window.PB;

  var GATHER_RANGE = 62;
  var WOOD_PER_HARVEST = 2;
  var FRUIT_PER_HARVEST = 3;
  var STONE_PER_HARVEST = 2;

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

  function scatterNodes(world, kind, count, rand) {
    var nodes = [];
    var tries = 0;
    while (nodes.length < count && tries < 400) {
      tries++;
      var x = 120 + rand() * (PB.WORLD_WIDTH - 240);
      var y = 120 + rand() * (PB.WORLD_HEIGHT - 240);
      if (PB.groundAt(world, x, y) !== 3) continue;
      var dx = x - world.centerX;
      var dy = y - (world.centerY + 120);
      if (dx * dx + dy * dy < 90 * 90) continue;
      var clear = true;
      for (var i = 0; i < nodes.length; i++) {
        var ox = nodes[i].x - x;
        var oy = nodes[i].y - y;
        if (ox * ox + oy * oy < 70 * 70) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;
      nodes.push({ kind: kind, x: x, y: y, harvests: 3, sway: rand() * Math.PI * 2 });
    }
    return nodes;
  }

  function createResourceNodes(world) {
    var rand = seededRandom(77);
    var nodes = [];
    nodes = nodes.concat(scatterNodes(world, 'tree', 24, rand));
    nodes = nodes.concat(scatterNodes(world, 'bush', 18, rand));
    nodes = nodes.concat(scatterNodes(world, 'rock', 14, rand));
    return nodes;
  }

  function createInventory() {
    return { wood: 0, fruit: 0, stone: 0, meat: 0 };
  }

  function nearestGatherable(nodes, player) {
    var best = null;
    var bestDist = GATHER_RANGE;
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.harvests <= 0) continue;
      var dx = n.x - player.x;
      var dy = n.y - player.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d < bestDist) {
        bestDist = d;
        best = n;
      }
    }
    return best;
  }

  // Returns a line to float above the node, or null when nothing is in reach.
  function tryGather(nodes, inventory, player) {
    if (player.gatherCooldown > 0) return null;
    var node = nearestGatherable(nodes, player);
    if (!node) return null;
    player.gatherCooldown = 0.5;
    node.harvests -= 1;
    if (node.kind === 'tree') {
      inventory.wood += WOOD_PER_HARVEST;
      return { x: node.x, y: node.y - 30, text: '+' + WOOD_PER_HARVEST + ' Kayu', color: '#ffd28a' };
    }
    if (node.kind === 'bush') {
      inventory.fruit += FRUIT_PER_HARVEST;
      return { x: node.x, y: node.y - 30, text: '+' + FRUIT_PER_HARVEST + ' Buah', color: '#ff9db0' };
    }
    inventory.stone += STONE_PER_HARVEST;
    return { x: node.x, y: node.y - 30, text: '+' + STONE_PER_HARVEST + ' Batu', color: '#d8d8d8' };
  }

  // Dawn regrows spent nodes so no day ever runs dry.
  function regrowAtDawn(nodes) {
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].harvests <= 0) nodes[i].harvests = 3;
    }
  }

  function drawResourceNodes(ctx, nodes, camera, tick) {
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.harvests <= 0) {
        // A spent tree is a stump; a spent bush is bare twigs.
        if (n.kind === 'tree') {
          ctx.fillStyle = '#7a5a35';
          ctx.fillRect(n.x - camera.x - 7, n.y - camera.y - 4, 14, 8);
        }
        continue;
      }
      var x = n.x - camera.x;
      var y = n.y - camera.y;
      if (x < -60 || x > 1020 || y < -60 || y > 660) continue;
      var sway = Math.sin(tick * 0.001 + n.sway) * 2;
      if (n.kind === 'tree') {
        ctx.fillStyle = '#7a5a35';
        ctx.fillRect(x - 4, y - 6, 8, 26);
        ctx.fillStyle = '#3f8f3a';
        ctx.beginPath();
        ctx.arc(x + sway, y - 26, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#55a84c';
        ctx.beginPath();
        ctx.arc(x + sway - 10, y - 16, 12, 0, Math.PI * 2);
        ctx.arc(x + sway + 10, y - 16, 12, 0, Math.PI * 2);
        ctx.fill();
      } else if (n.kind === 'bush') {
        ctx.fillStyle = '#2f7d32';
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, Math.PI * 2);
        ctx.arc(x - 11, y + 5, 10, 0, Math.PI * 2);
        ctx.arc(x + 11, y + 5, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff5d73';
        ctx.beginPath();
        ctx.arc(x - 6 + sway, y - 4, 3.5, 0, Math.PI * 2);
        ctx.arc(x + 7, y + 2, 3.5, 0, Math.PI * 2);
        ctx.arc(x + 1 - sway, y - 9, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#8d9299';
        ctx.beginPath();
        ctx.moveTo(x - 16, y + 10);
        ctx.lineTo(x - 8, y - 12);
        ctx.lineTo(x + 6, y - 14);
        ctx.lineTo(x + 17, y + 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#a9adb3';
        ctx.beginPath();
        ctx.moveTo(x - 8, y - 12);
        ctx.lineTo(x + 6, y - 14);
        ctx.lineTo(x + 2, y - 2);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  PB.createResourceNodes = createResourceNodes;
  PB.createInventory = createInventory;
  PB.nearestGatherable = nearestGatherable;
  PB.tryGather = tryGather;
  PB.regrowAtDawn = regrowAtDawn;
  PB.drawResourceNodes = drawResourceNodes;
})();
