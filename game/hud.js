// hud.js — the survivor's readouts: health, hunger, pack and the day.
//
// The HUD sits in the same hand-drawn art as the island: wooden panels,
// round bars and small painted icons, so the numbers never feel pasted on.

(function () {
  'use strict';
  window.PB = window.PB || {};
  var PB = window.PB;

  function createFloatTexts() {
    return [];
  }

  function spawnFloatText(floats, fx) {
    if (!fx) return;
    floats.push({ x: fx.x, y: fx.y, text: fx.text, color: fx.color || '#ffffff', life: 1.4 });
  }

  function updateFloats(floats, dt) {
    for (var i = floats.length - 1; i >= 0; i--) {
      floats[i].life -= dt;
      floats[i].y -= 26 * dt;
      if (floats[i].life <= 0) floats.splice(i, 1);
    }
  }

  function drawFloats(ctx, floats, camera) {
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    for (var i = 0; i < floats.length; i++) {
      var f = floats[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x - camera.x, f.y - camera.y);
    }
    ctx.globalAlpha = 1;
  }

  function bar(ctx, x, y, w, h, frac, fill, label) {
    ctx.fillStyle = 'rgba(20, 26, 18, 0.75)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#3a2a18';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, Math.max(0, w * frac), h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + h - 4);
  }

  function drawHud(ctx, state) {
    var world = state.world;
    var player = state.player;
    var inv = state.inventory;
    // Top-left panel: health, hunger, day and the sun/moon dial.
    ctx.fillStyle = 'rgba(30, 40, 26, 0.72)';
    ctx.fillRect(12, 12, 268, 108);
    ctx.strokeStyle = '#8a6b3f';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, 268, 108);
    bar(ctx, 24, 24, 180, 16, player.health / 100, '#d94f3d', 'Sehat ' + Math.ceil(player.health));
    bar(ctx, 24, 48, 180, 16, player.hunger / 100, '#e8a13c', 'Lapar ' + Math.ceil(player.hunger));
    ctx.fillStyle = '#e8f0d8';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('Hari ' + world.day, 24, 92);
    var night = PB.isNightAt(world);
    ctx.fillText(night ? 'Malam — waspada serigala!' : 'Siang — kumpulkan bekal', 24, 110);
    // Sun / moon dial.
    var dialX = 246;
    var dialY = 60;
    ctx.strokeStyle = '#cfe3c0';
    ctx.beginPath();
    ctx.arc(dialX, dialY, 22, 0, Math.PI * 2);
    ctx.stroke();
    var ang = -Math.PI / 2 + world.timeOfDay * Math.PI * 2;
    var px = dialX + Math.cos(ang) * 22;
    var py = dialY + Math.sin(ang) * 22;
    ctx.fillStyle = night ? '#f4f1de' : '#ffd94d';
    ctx.beginPath();
    ctx.arc(px, py, 8, 0, Math.PI * 2);
    ctx.fill();
    // Bottom-left panel: the pack.
    ctx.fillStyle = 'rgba(30, 40, 26, 0.72)';
    ctx.fillRect(12, 540, 330, 48);
    ctx.strokeStyle = '#8a6b3f';
    ctx.strokeRect(12, 540, 330, 48);
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillStyle = '#e8f0d8';
    ctx.fillText('Kayu ' + inv.wood + '   Buah ' + inv.fruit + '   Batu ' + inv.stone + '   Daging ' + inv.meat, 24, 561);
    ctx.fillStyle = '#ffd28a';
    ctx.fillText('Obor: ' + (player.hasTorch ? 'ada' : 'belum (3)') + '   Gubuk: 5 kayu (1)   Api: 3 kayu+2 batu (2)', 24, 580);
    // A hint line for whatever is nearest.
    if (state.hint) {
      ctx.fillStyle = 'rgba(20, 26, 18, 0.8)';
      var w = ctx.measureText(state.hint).width + 20;
      ctx.fillRect(480 - w / 2, 556, w, 28);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 14px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.hint, 480, 575);
      ctx.textAlign = 'left';
    }
  }

  function drawMenu(ctx) {
    ctx.fillStyle = 'rgba(10, 18, 12, 0.72)';
    ctx.fillRect(0, 0, 960, 600);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText('PULAU BERTAHAN', 480, 150);
    ctx.fillStyle = '#e8f0d8';
    ctx.font = '20px Georgia, serif';
    ctx.fillText('Terdampar di sebuah pulau. Kumpulkan kayu, buah dan batu di siang hari,', 480, 205);
    ctx.fillText('bangun gubuk dan api unggun, lalu bertahanlah dari serigala di malam hari.', 480, 235);
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillStyle = '#ffd28a';
    ctx.fillText('WASD / panah bergerak  ·  E kumpul  ·  1 gubuk  ·  2 api unggun  ·  3 obor', 480, 300);
    ctx.fillText('Spasi serang dengan tombak  ·  F makan buah  ·  G makan daging  ·  Klik untuk berjalan', 480, 328);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('Tekan Enter atau klik untuk mulai', 480, 400);
    ctx.textAlign = 'left';
  }

  function drawGameOver(ctx, state) {
    ctx.fillStyle = 'rgba(10, 8, 8, 0.78)';
    ctx.fillRect(0, 0, 960, 600);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a75';
    ctx.font = 'bold 46px Georgia, serif';
    ctx.fillText('Kamu tidak bertahan...', 480, 190);
    ctx.fillStyle = '#e8f0d8';
    ctx.font = '20px Georgia, serif';
    ctx.fillText('Bertahan ' + (state.world.day - 1) + ' hari  ·  ' + state.stats.wolvesDown + ' serigala dikalahkan  ·  ' + state.stats.gathered + ' bahan dikumpulkan', 480, 250);
    ctx.fillText('Pulau ini masih menunggumu mencoba lagi.', 480, 282);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('Tekan R untuk mencoba lagi', 480, 350);
    ctx.textAlign = 'left';
  }

  PB.createFloatTexts = createFloatTexts;
  PB.spawnFloatText = spawnFloatText;
  PB.updateFloats = updateFloats;
  PB.drawFloats = drawFloats;
  PB.drawHud = drawHud;
  PB.drawMenu = drawMenu;
  PB.drawGameOver = drawGameOver;
})();
