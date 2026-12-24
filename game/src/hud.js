// 2D Canvas HUD: objective panel, beacon pips, compass bar, 1:1 terrain minimap, and full world map.

import { LANDMARKS, OVERLOOKS, ROADS, WORLD } from './config.js';
import { getActiveLandmark, getLitCount } from './quests.js';
import { getRoadMask, getTerrainColor, getTerrainHeight, getTerrainNormal } from './terrain.js';

export class HudRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.mapTex = this._bakeMapTexture(240);
  }

  _bakeMapTexture(size) {
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const ctx = off.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;

    for (let py = 0; py < size; py++) {
      const wz = -WORLD.half + (py / (size - 1)) * WORLD.size;
      for (let px = 0; px < size; px++) {
        const wx = -WORLD.half + (px / (size - 1)) * WORLD.size;
        const h = getTerrainHeight(wx, wz);
        const n = getTerrainNormal(wx, wz);
        const road = getRoadMask(wx, wz);
        const col = getTerrainColor(wx, wz, h, n[1]);

        let r = col[0];
        let g = col[1];
        let b = col[2];

        // Subtle topographic contour rings
        if (h > WORLD.seaLevel + 0.35 && road < 0.25) {
          const contour = Math.abs(((h * 0.45) % 1) - 0.5);
          if (contour < 0.05) {
            r *= 0.84; g *= 0.84; b *= 0.84;
          }
        }

        // Light directional hillshade from NE sun
        const shade = Math.max(0.7, Math.min(1.18, 0.85 + n[0] * 0.35 - n[2] * 0.3));
        if (h < WORLD.seaLevel + 0.2) {
          r = 0.14; g = 0.37; b = 0.52;
        } else {
          r *= shade; g *= shade; b *= shade;
        }

        const idx = (py * size + px) * 4;
        data[idx] = Math.round(Math.min(1, r) * 255);
        data[idx + 1] = Math.round(Math.min(1, g) * 255);
        data[idx + 2] = Math.round(Math.min(1, b) * 255);
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Draw crisp road network lines on top for high readability
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 224, 178, 0.88)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const pts of ROADS) {
      ctx.beginPath();
      pts.forEach(([x, z], i) => {
        const mx = ((x + WORLD.half) / WORLD.size) * size;
        const my = ((z + WORLD.half) / WORLD.size) * size;
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      });
      ctx.stroke();
    }
    ctx.restore();

    return off;
  }

  resize(width, height) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(width * dpr));
    this.canvas.height = Math.max(1, Math.floor(height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = width;
    this.h = height;
  }

  _drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  render(player, quest, shards, showMap, hideHud = false) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (hideHud) return;

    const litCount = getLitCount(quest);
    const active = getActiveLandmark(quest, player);

    this._drawObjectivePanel(ctx, player, quest, shards, litCount, active);
    this._drawCompass(ctx, player, active);
    this._drawMinimap(ctx, player, quest, shards, active);
    this._drawBottomStatus(ctx, player, active);

    if (quest.bannerTimer > 0 && quest.bannerText) {
      this._drawBanner(ctx, quest);
    }

    if (showMap) {
      this._drawFullMap(ctx, player, quest, shards, active);
    }
  }

  _drawObjectivePanel(ctx, player, quest, shards, litCount, active) {
    const x = 18, y = 18, w = 264, h = 114;
    ctx.save();
    this._drawRoundRect(ctx, x, y, w, h, 14);
    ctx.fillStyle = 'rgba(16, 26, 36, 0.76)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 228, 176, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#f5b95e';
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('WINDVANE VALLEY  •  OBJECTIVE', x + 14, y + 21);

    ctx.fillStyle = '#f8f4ec';
    ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
    const title = active ? `Relight ${active.name}` : 'All Beacons Restored!';
    ctx.fillText(title, x + 14, y + 43);

    if (active) {
      const dist = Math.round(Math.hypot(player.x - active.x, player.z - active.z));
      ctx.fillStyle = '#cbd6e2';
      ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${active.region}  •  ${dist} m away`, x + 14, y + 61);
    } else {
      ctx.fillStyle = '#a8e0c4';
      ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('The horizon glows bright across the valley.', x + 14, y + 61);
    }

    // Beacon progress pips
    ctx.fillStyle = '#f5b95e';
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Beacons ${litCount}/${LANDMARKS.length}`, x + 14, y + 87);

    const pipStart = x + 104;
    LANDMARKS.forEach((lm, i) => {
      const px = pipStart + i * 16;
      const py = y + 83;
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fillStyle = quest.lit[lm.id] ? '#ffd27a' : 'rgba(255,255,255,0.22)';
      ctx.fill();
      if (active && active.id === lm.id) {
        ctx.strokeStyle = '#7ce8ff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    });

    // Shard counter
    const totalShards = shards.length;
    ctx.fillStyle = '#7ce8ff';
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`◆ Shards ${quest.shardsCollected}/${totalShards}`, x + 14, y + 105);

    ctx.restore();
  }

  _drawCompass(ctx, player, active) {
    const cw = 300, ch = 28;
    const cx = (this.w - cw) * 0.5;
    const cy = 18;
    ctx.save();
    this._drawRoundRect(ctx, cx, cy, cw, ch, 14);
    ctx.fillStyle = 'rgba(16, 26, 36, 0.68)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 228, 176, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.rect(cx + 12, cy, cw - 24, ch);
    ctx.clip();

    const dirs = [
      { label: 'N', yaw: 0 },
      { label: 'NE', yaw: -Math.PI * 0.25 },
      { label: 'E', yaw: -Math.PI * 0.5 },
      { label: 'SE', yaw: -Math.PI * 0.75 },
      { label: 'S', yaw: Math.PI },
      { label: 'SW', yaw: Math.PI * 0.75 },
      { label: 'W', yaw: Math.PI * 0.5 },
      { label: 'NW', yaw: Math.PI * 0.25 },
    ];

    const pxPerRad = 115;
    const normDiff = (a, b) => {
      let d = a - b;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    };

    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    dirs.forEach((d) => {
      const diff = normDiff(d.yaw, player.camYaw);
      const sx = this.w * 0.5 - diff * pxPerRad;
      if (sx > cx && sx < cx + cw) {
        ctx.fillStyle = d.label === 'N' ? '#f5b95e' : 'rgba(240,244,248,0.72)';
        ctx.fillText(d.label, sx, cy + 18);
      }
    });

    if (active) {
      const targetYaw = Math.atan2(-(active.x - player.x), -(active.z - player.z));
      const diff = normDiff(targetYaw, player.camYaw);
      const sx = Math.max(cx + 18, Math.min(cx + cw - 18, this.w * 0.5 - diff * pxPerRad));
      ctx.fillStyle = '#7ce8ff';
      ctx.beginPath();
      ctx.moveTo(sx, cy + 5);
      ctx.lineTo(sx - 5, cy + 13);
      ctx.lineTo(sx + 5, cy + 13);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  _drawMapContents(ctx, x, y, size, player, quest, shards, active, showLabels) {
    ctx.drawImage(this.mapTex, x, y, size, size);

    const toMap = (wx, wz) => [
      x + ((wx + WORLD.half) / WORLD.size) * size,
      y + ((wz + WORLD.half) / WORLD.size) * size,
    ];

    // Traveled breadcrumb route
    if (player.trail.length > 1) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = showLabels ? 2.5 : 1.6;
      ctx.beginPath();
      player.trail.forEach(([tx, tz], i) => {
        const [mx, my] = toMap(tx, tz);
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Active quest route dashed line
    if (active) {
      const [px, py] = toMap(player.x, player.z);
      const [ax, ay] = toMap(active.x, active.z);
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = '#ffd27a';
      ctx.lineWidth = showLabels ? 2.6 : 1.8;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.restore();
    }

    // Wind shards
    shards.forEach((s) => {
      if (s.collected) return;
      const [sx, sy] = toMap(s.x, s.z);
      ctx.fillStyle = '#5ee8ff';
      ctx.beginPath();
      ctx.arc(sx, sy, showLabels ? 3.8 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    });

    // Overlooks (full map only)
    if (showLabels) {
      OVERLOOKS.forEach((ov) => {
        const [ox, oy] = toMap(ov.x, ov.z);
        ctx.fillStyle = quest.overlooksFound[ov.id] ? '#d6f5d6' : 'rgba(255,255,255,0.65)';
        ctx.fillRect(ox - 3, oy - 3, 6, 6);
      });
    }

    // Landmarks
    LANDMARKS.forEach((lm) => {
      const [lx, ly] = toMap(lm.x, lm.z);
      const lit = quest.lit[lm.id];
      const isAct = active && active.id === lm.id;

      if (isAct) {
        ctx.beginPath();
        ctx.arc(lx, ly, showLabels ? 11 : 7, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(124, 232, 255, 0.9)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(lx, ly, showLabels ? 6.5 : 4.2, 0, Math.PI * 2);
      ctx.fillStyle = lit ? '#ffd27a' : '#ff6b52';
      ctx.fill();
      ctx.strokeStyle = '#182430';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      if (showLabels) {
        ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = 'rgba(12, 18, 26, 0.85)';
        ctx.textAlign = 'center';
        ctx.fillText(lm.name, lx + 1, ly - 12 + 1);
        ctx.fillStyle = lit ? '#ffd98a' : '#fff5e6';
        ctx.fillText(lm.name, lx, ly - 12);
      }
    });

    // Player arrow
    const [px, py] = toMap(player.x, player.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-player.yaw);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#101822';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, showLabels ? -9 : -7);
    ctx.lineTo(showLabels ? 6 : 4.8, showLabels ? 7 : 5.2);
    ctx.lineTo(0, showLabels ? 3.5 : 2.5);
    ctx.lineTo(showLabels ? -6 : -4.8, showLabels ? 7 : 5.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawMinimap(ctx, player, quest, shards, active) {
    const size = 166;
    const x = this.w - size - 18;
    const y = 18;

    ctx.save();
    this._drawRoundRect(ctx, x - 4, y - 4, size + 8, size + 8, 16);
    ctx.fillStyle = 'rgba(16, 26, 36, 0.8)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 228, 176, 0.38)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    this._drawRoundRect(ctx, x, y, size, size, 12);
    ctx.clip();
    this._drawMapContents(ctx, x, y, size, player, quest, shards, active, false);
    ctx.restore();

    // Label below minimap with crisp readability pill
    ctx.save();
    this._drawRoundRect(ctx, x + size - 108, y + size + 8, 108, 18, 9);
    ctx.fillStyle = 'rgba(16, 26, 36, 0.72)';
    ctx.fill();
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f6f2e8';
    ctx.textAlign = 'center';
    ctx.fillText('MAP [M]  •  N ↑', x + size - 54, y + size + 20.5);
    ctx.restore();
  }

  _drawBottomStatus(ctx, player) {
    const w = 310, h = 44;
    const x = 18, y = this.h - h - 18;
    ctx.save();
    this._drawRoundRect(ctx, x, y, w, h, 12);
    ctx.fillStyle = 'rgba(16, 26, 36, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 228, 176, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = player.onSkiff ? '#ffd27a' : '#b8e0ff';
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(player.onSkiff ? 'WIND SKIFF' : 'ON FOOT', x + 14, y + 18);

    ctx.fillStyle = '#e8edf2';
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${Math.round(player.speed * 3.2)} km/h`, x + 102, y + 18);

    // Stamina bar
    const bx = x + 14, by = y + 27, bw = 185, bh = 7;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    this._drawRoundRect(ctx, bx, by, bw, bh, 4);
    ctx.fill();
    ctx.fillStyle = player.boostTimer > 0 ? '#7ce8ff' : '#f5b95e';
    this._drawRoundRect(ctx, bx, by, Math.max(4, bw * (player.stamina / 100)), bh, 4);
    ctx.fill();

    ctx.fillStyle = 'rgba(220,230,240,0.82)';
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('[F] Skiff  [Shift] Boost', x + 208, y + 34);
    ctx.restore();

    // Right compact controls hint
    ctx.save();
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(246, 242, 232, 0.78)';
    ctx.textAlign = 'right';
    ctx.fillText('WASD Move  •  Drag/Q/E Look  •  Space Jump  •  M Map', this.w - 20, this.h - 22);
    ctx.restore();
  }

  _drawBanner(ctx, quest) {
    const alpha = Math.min(1, quest.bannerTimer * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    const w = 360, h = 64;
    const x = (this.w - w) * 0.5;
    const y = this.h - 134;
    this._drawRoundRect(ctx, x, y, w, h, 16);
    ctx.fillStyle = 'rgba(16, 26, 36, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 210, 122, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd98a';
    ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(quest.bannerText, this.w * 0.5, y + 29);

    ctx.fillStyle = '#dce6f0';
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(quest.bannerSub, this.w * 0.5, y + 49);
    ctx.restore();
  }

  _drawFullMap(ctx, player, quest, shards, active) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 16, 24, 0.72)';
    ctx.fillRect(0, 0, this.w, this.h);

    const mapSize = Math.min(this.h - 110, this.w - 300, 560);
    const panelW = mapSize + 240;
    const panelH = mapSize + 56;
    const px = (this.w - panelW) * 0.5;
    const py = (this.h - panelH) * 0.5;

    this._drawRoundRect(ctx, px, py, panelW, panelH, 18);
    ctx.fillStyle = 'rgba(16, 26, 36, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 228, 176, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const mx = px + 24;
    const my = py + 32;
    ctx.save();
    this._drawRoundRect(ctx, mx, my, mapSize, mapSize, 12);
    ctx.clip();
    this._drawMapContents(ctx, mx, my, mapSize, player, quest, shards, active, true);
    ctx.restore();

    // Legend & Quest list sidebar
    const sx = mx + mapSize + 24;
    ctx.fillStyle = '#f5b95e';
    ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Valley Chart', sx, my + 24);

    ctx.fillStyle = '#cbd6e2';
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Beacons: ${getLitCount(quest)} / ${LANDMARKS.length}`, sx, my + 48);
    ctx.fillText(`Wind Shards: ${quest.shardsCollected} / ${shards.length}`, sx, my + 66);

    ctx.fillStyle = '#f5b95e';
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('LANDMARKS', sx, my + 98);

    LANDMARKS.forEach((lm, i) => {
      const ly = my + 122 + i * 44;
      const lit = quest.lit[lm.id];
      ctx.beginPath();
      ctx.arc(sx + 7, ly - 4, 5, 0, Math.PI * 2);
      ctx.fillStyle = lit ? '#ffd27a' : '#ff6b52';
      ctx.fill();

      ctx.fillStyle = lit ? '#ffd98a' : '#f4f0e8';
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(lm.name, sx + 20, ly);

      ctx.fillStyle = '#9db0c2';
      ctx.font = '500 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(lit ? 'Relit' : lm.region, sx + 20, ly + 15);
    });

    ctx.fillStyle = 'rgba(220,230,240,0.78)';
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Press [M] to return', sx, my + mapSize - 6);
    ctx.restore();
  }
}
