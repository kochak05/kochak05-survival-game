// player.js — the survivor: movement, health, hunger and eating.
//
// The survivor walks the island on foot, gets hungry as the day passes
// and gets hurt when a wolf's teeth find them. Fruit fills the belly a
// little, cooked meat a lot, and a full belly slowly mends wounds.

(function () {
  'use strict';
  window.PB = window.PB || {};
  var PB = window.PB;

  var WALK_SPEED = 175;
  var HUNGER_DRAIN_PER_SECOND = 0.85;
  var STARVE_DAMAGE_PER_SECOND = 3;
  var HEAL_PER_SECOND = 1.6;

  function createPlayer(world) {
    return {
      x: world.centerX,
      y: world.centerY + 120,
      facingX: 0,
      facingY: -1,
      health: 100,
      hunger: 100,
      hasTorch: false,
      moveTarget: null,
      hurtFlash: 0,
      attackTimer: 0,
      attackCooldown: 0,
      gatherCooldown: 0,
    };
  }

  function updatePlayer(player, world, input, dt) {
    var dx = 0;
    var dy = 0;
    if (input.left) dx -= 1;
    if (input.right) dx += 1;
    if (input.up) dy -= 1;
    if (input.down) dy += 1;
    if (dx === 0 && dy === 0 && player.moveTarget) {
      var tx = player.moveTarget.x - player.x;
      var ty = player.moveTarget.y - player.y;
      var dist = Math.sqrt(tx * tx + ty * ty);
      if (dist < 8) {
        player.moveTarget = null;
      } else {
        dx = tx / dist;
        dy = ty / dist;
      }
    }
    if (dx !== 0 || dy !== 0) {
      var len = Math.sqrt(dx * dx + dy * dy);
      dx /= len;
      dy /= len;
      player.facingX = dx;
      player.facingY = dy;
      var nx = player.x + dx * WALK_SPEED * dt;
      var ny = player.y + dy * WALK_SPEED * dt;
      // The survivor stays on land: water blocks the way.
      if (!PB.isWaterAt(world, nx, player.y)) player.x = nx;
      if (!PB.isWaterAt(world, player.x, ny)) player.y = ny;
      player.x = Math.max(24, Math.min(PB.WORLD_WIDTH - 24, player.x));
      player.y = Math.max(24, Math.min(PB.WORLD_HEIGHT - 24, player.y));
    }
    // Hunger always drains; an empty belly starts eating health.
    player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN_PER_SECOND * dt);
    if (player.hunger <= 0) {
      player.health = Math.max(0, player.health - STARVE_DAMAGE_PER_SECOND * dt);
    } else if (player.hunger > 55 && player.health > 0 && player.health < 100) {
      player.health = Math.min(100, player.health + HEAL_PER_SECOND * dt);
    }
    if (player.hurtFlash > 0) player.hurtFlash -= dt;
    if (player.attackTimer > 0) player.attackTimer -= dt;
    if (player.attackCooldown > 0) player.attackCooldown -= dt;
    if (player.gatherCooldown > 0) player.gatherCooldown -= dt;
  }

  function hurtPlayer(player, amount) {
    if (player.health <= 0) return;
    player.health = Math.max(0, player.health - amount);
    player.hurtFlash = 0.35;
  }

  function eatFood(player, kind) {
    if (kind === 'fruit') {
      if (player.hunger >= 100) return false;
      player.hunger = Math.min(100, player.hunger + 25);
      return true;
    }
    if (kind === 'meat') {
      if (player.hunger >= 100) return false;
      player.hunger = Math.min(100, player.hunger + 45);
      return true;
    }
    return false;
  }

  // The torch's circle of light at night; zero by day or without a torch.
  function playerTorchRadius(player, world) {
    if (!player.hasTorch) return 0;
    if (!PB.isNightAt(world)) return 0;
    return 150;
  }

  function drawPlayer(ctx, player, camera, tick) {
    var x = player.x - camera.x;
    var y = player.y - camera.y;
    var bob = Math.sin(tick * 0.012) * 1.5;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 14, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: a sturdy islander in a green tunic.
    ctx.fillStyle = player.hurtFlash > 0 && Math.floor(tick / 80) % 2 === 0 ? '#ff6b5e' : '#3e7d3a';
    ctx.beginPath();
    ctx.arc(x, y + bob, 13, 0, Math.PI * 2);
    ctx.fill();
    // Straw hat.
    ctx.fillStyle = '#d9b96a';
    ctx.beginPath();
    ctx.ellipse(x, y - 8 + bob, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b8934a';
    ctx.beginPath();
    ctx.arc(x, y - 9 + bob, 7, Math.PI, 0);
    ctx.fill();
    // Eyes look where the survivor faces.
    ctx.fillStyle = '#1c1c1c';
    ctx.beginPath();
    ctx.arc(x + player.facingX * 5 - 3, y - 2 + bob + player.facingY * 3, 1.8, 0, Math.PI * 2);
    ctx.arc(x + player.facingX * 5 + 3, y - 2 + bob + player.facingY * 3, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Spear, swung when attacking.
    var swing = player.attackTimer > 0 ? (0.45 - player.attackTimer) / 0.45 : 0;
    var baseAngle = Math.atan2(player.facingY, player.facingX);
    var angle = baseAngle - 0.9 + swing * 1.8;
    var sx = x + Math.cos(angle) * 26;
    var sy = y + bob + Math.sin(angle) * 26;
    ctx.strokeStyle = '#8a6b3f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y + bob);
    ctx.lineTo(sx, sy);
    ctx.stroke();
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(angle) * 9, sy + Math.sin(angle) * 9);
    ctx.lineTo(sx + Math.cos(angle + 2.5) * 5, sy + Math.sin(angle + 2.5) * 5);
    ctx.lineTo(sx + Math.cos(angle - 2.5) * 5, sy + Math.sin(angle - 2.5) * 5);
    ctx.closePath();
    ctx.fill();
    // Torch flame when carried.
    if (player.hasTorch) {
      var fx = x - player.facingX * 14;
      var fy = y + bob - player.facingY * 14 - 6;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(fx, fy, 5 + Math.sin(tick * 0.02) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff7b24';
      ctx.beginPath();
      ctx.arc(fx, fy - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  PB.createPlayer = createPlayer;
  PB.updatePlayer = updatePlayer;
  PB.hurtPlayer = hurtPlayer;
  PB.eatFood = eatFood;
  PB.playerTorchRadius = playerTorchRadius;
  PB.drawPlayer = drawPlayer;
})();
