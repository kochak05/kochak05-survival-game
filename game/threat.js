// threat.js — the wolves: the night's danger, and the meat they leave.
//
// When the sun is up the island is quiet. At night wolves slip out of
// the dark and close in on the survivor. They shy away from firelight and
// will not enter a hut's doorway, but a survivor caught in the open with
// no light is fair game. A spear keeps them honest, and a fallen wolf
// leaves meat worth eating.

(function () {
  'use strict';
  window.PB = window.PB || {};
  var PB = window.PB;

  var WOLF_SPEED = 108;
  var WOLF_BITE_RANGE = 34;
  var WOLF_BITE_DAMAGE = 12;
  var SPEAR_RANGE = 72;
  var SPEAR_ARC = 1.1;

  function createWolfPack() {
    return { wolves: [], drops: [], spawnTimer: 4 };
  }

  function spawnWolf(world, player, pack) {
    var angle = Math.random() * Math.PI * 2;
    var dist = 420 + Math.random() * 120;
    var x = player.x + Math.cos(angle) * dist;
    var y = player.y + Math.sin(angle) * dist;
    x = Math.max(40, Math.min(PB.WORLD_WIDTH - 40, x));
    y = Math.max(40, Math.min(PB.WORLD_HEIGHT - 40, y));
    if (PB.isWaterAt(world, x, y)) return;
    pack.wolves.push({
      x: x,
      y: y,
      health: 2,
      biteCooldown: 0,
      stalkAngle: angle,
      phase: Math.random() * Math.PI * 2,
    });
  }

  function updateWolves(world, structures, player, pack, dt, day) {
    var night = PB.isNightAt(world);
    if (night) {
      var cap = Math.min(2 + day, 6);
      pack.spawnTimer -= dt;
      if (pack.spawnTimer <= 0 && pack.wolves.length < cap) {
        spawnWolf(world, player, pack);
        pack.spawnTimer = 8;
      }
    }
    for (var i = pack.wolves.length - 1; i >= 0; i--) {
      var w = pack.wolves[i];
      if (w.biteCooldown > 0) w.biteCooldown -= dt;
      var dx = player.x - w.x;
      var dy = player.y - w.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 1) dist = 1;
      var lit = PB.lightRadiusAt(world, structures, player, w.x, w.y) > 0;
      var sheltered = PB.isInsideHut(structures, player.x, player.y);
      var dirX = dx / dist;
      var dirY = dy / dist;
      if (sheltered && dist > 90) {
        // The survivor is safe indoors: the wolf paces outside the hut.
        w.stalkAngle += dt * 0.8;
        var ox = player.x + Math.cos(w.stalkAngle) * 95;
        var oy = player.y + Math.sin(w.stalkAngle) * 95;
        w.x += (ox - w.x) * dt * 1.5;
        w.y += (oy - w.y) * dt * 1.5;
      } else if (lit && dist > 110) {
        // Firelight holds the wolf at the edge of the glow.
        w.stalkAngle += dt * 0.6;
        var lx = player.x + Math.cos(w.stalkAngle) * 130;
        var ly = player.y + Math.sin(w.stalkAngle) * 130;
        w.x += (lx - w.x) * dt * 1.2;
        w.y += (ly - w.y) * dt * 1.2;
      } else if (!night && dist > 500) {
        // Daybreak sends the pack back into the trees.
        w.x -= dirX * WOLF_SPEED * dt;
        w.y -= dirY * WOLF_SPEED * dt;
        if (dist > 700) {
          pack.wolves.splice(i, 1);
          continue;
        }
      } else {
        // Close in and bite.
        w.x += dirX * WOLF_SPEED * dt;
        w.y += dirY * WOLF_SPEED * dt;
        if (dist < WOLF_BITE_RANGE && w.biteCooldown <= 0 && player.health > 0) {
          PB.hurtPlayer(player, WOLF_BITE_DAMAGE);
          w.biteCooldown = 1.2;
          player.x += dirX * 14;
          player.y += dirY * 14;
          return { hit: true, x: player.x, y: player.y - 24, text: '-' + WOLF_BITE_DAMAGE, color: '#ff6b5e' };
        }
      }
      w.phase += dt * 6;
    }
    return null;
  }

  // The spear sweeps an arc in front of the survivor.
  function spearAttack(player, pack) {
    if (player.attackCooldown > 0) return null;
    player.attackCooldown = 0.45;
    player.attackTimer = 0.45;
    var base = Math.atan2(player.facingY, player.facingX);
    var kills = 0;
    var hits = 0;
    for (var i = pack.wolves.length - 1; i >= 0; i--) {
      var w = pack.wolves[i];
      var dx = w.x - player.x;
      var dy = w.y - player.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > SPEAR_RANGE) continue;
      var ang = Math.atan2(dy, dx);
      var diff = ang - base;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > SPEAR_ARC) continue;
      w.health -= 1;
      hits++;
      w.x += Math.cos(ang) * 26;
      w.y += Math.sin(ang) * 26;
      if (w.health <= 0) {
        pack.drops.push({ kind: 'meat', x: w.x, y: w.y });
        pack.wolves.splice(i, 1);
        kills++;
      }
    }
    if (kills > 0) return { kills: kills, hits: hits };
    if (hits > 0) return { kills: 0, hits: hits };
    return null;
  }

  // Walking over a drop picks it up.
  function collectDrops(inventory, player, pack) {
    for (var i = pack.drops.length - 1; i >= 0; i--) {
      var d = pack.drops[i];
      var dx = d.x - player.x;
      var dy = d.y - player.y;
      if (dx * dx + dy * dy < 34 * 34) {
        inventory.meat += 1;
        pack.drops.splice(i, 1);
        return { x: d.x, y: d.y - 20, text: '+1 Daging', color: '#ffb08a' };
      }
    }
    return null;
  }

  function drawWolves(ctx, pack, camera, tick) {
    for (var i = 0; i < pack.wolves.length; i++) {
      var w = pack.wolves[i];
      var x = w.x - camera.x;
      var y = w.y - camera.y;
      if (x < -60 || x > 1020 || y < -60 || y > 660) continue;
      var run = Math.sin(w.phase) * 2;
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(x, y + 10, 16, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Body.
      ctx.fillStyle = '#6e6e78';
      ctx.beginPath();
      ctx.ellipse(x, y + run, 18, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // Head.
      ctx.beginPath();
      ctx.arc(x + 16, y - 4 + run, 9, 0, Math.PI * 2);
      ctx.fill();
      // Snout.
      ctx.fillStyle = '#55555e';
      ctx.beginPath();
      ctx.arc(x + 23, y - 2 + run, 5, 0, Math.PI * 2);
      ctx.fill();
      // Ears.
      ctx.fillStyle = '#6e6e78';
      ctx.beginPath();
      ctx.moveTo(x + 10, y - 11 + run);
      ctx.lineTo(x + 13, y - 19 + run);
      ctx.lineTo(x + 17, y - 11 + run);
      ctx.closePath();
      ctx.fill();
      // Tail.
      ctx.strokeStyle = '#6e6e78';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 17, y + run);
      ctx.quadraticCurveTo(x - 26, y - 6 + run, x - 22, y - 12 + run);
      ctx.stroke();
      // Eyes glow at night.
      ctx.fillStyle = '#ff5340';
      ctx.beginPath();
      ctx.arc(x + 18, y - 6 + run, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    for (var j = 0; j < pack.drops.length; j++) {
      var d = pack.drops[j];
      var px = d.x - camera.x;
      var py = d.y - camera.y;
      ctx.fillStyle = '#c65a4a';
      ctx.beginPath();
      ctx.ellipse(px, py, 9, 6, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8a08f';
      ctx.beginPath();
      ctx.ellipse(px - 2, py - 2, 4, 2.5, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  PB.createWolfPack = createWolfPack;
  PB.updateWolves = updateWolves;
  PB.spearAttack = spearAttack;
  PB.collectDrops = collectDrops;
  PB.drawWolves = drawWolves;
})();
