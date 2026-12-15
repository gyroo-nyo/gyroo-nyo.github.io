(() => {
  'use strict';

  // --- Constants & math helpers (ported from Flight.swift / Sky.swift) ---
  const W = 1280;
  const H = 800;
  const TAU = Math.PI * 2;
  const unit = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const ease = (f) => {
    const u = unit(f);
    return u * u * (3 - 2 * u);
  };
  const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
  const len = (x, y) => Math.hypot(x, y);

  function makeRng(seed = 164) {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // --- Procedural noise (Sky.swift) ---
  const grain = new Float32Array(65536);
  {
    const r = makeRng(164);
    for (let i = 0; i < 65536; i++) grain[i] = r();
  }

  function noise(x, y) {
    const i = Math.floor(x);
    const j = Math.floor(y);
    let a = x - i;
    let b = y - j;
    a = a * a * (3 - 2 * a);
    b = b * b * (3 - 2 * b);
    const n = (i + j * 251) & 65535;
    const n1 = (n + 1) & 65535;
    const n2 = (n + 251) & 65535;
    const n3 = (n + 252) & 65535;
    return (
      (grain[n] * (1 - a) + grain[n1] * a) * (1 - b) +
      (grain[n2] * (1 - a) + grain[n3] * a) * b
    );
  }

  function vapor(x, y) {
    return (
      noise(x, y) * 0.51 +
      noise(2.1 * x, 2.1 * y) * 0.26 +
      noise(x * 4.2, y * 4.2) * 0.13 +
      noise(x * 8.5, y * 8.5) * 0.07 +
      noise(x * 17, y * 17) * 0.03
    );
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  // --- Procedural Sky, Sun Disc, Cirrus, and Dawn Meadow Landscape (Sky.swift) ---
  const SKY_W = 800;
  const SKY_H = 500;
  const LIGHTS = {
    dawn: {
      top: [29, 42, 72],
      mid: [225, 143, 129],
      low: [255, 210, 146],
      fire: [110, 96, 52],
      dark: [24, 25, 44],
      sun: [0.71, 0.567],
    },
    morning: {
      top: [19, 63, 89],
      mid: [155, 199, 201],
      low: [255, 217, 168],
      fire: [95, 80, 55],
      dark: [15, 43, 55],
      sun: [0.75, 0.36],
    },
  };

  function buildExposures() {
    const keys = ['dawn', 'morning'];
    const side = Math.ceil(SKY_H * 0.18) + 2;
    const halfSide = side >> 1;
    const rand = makeRng(164);

    const ridges = Array.from({ length: 5 }, () => new Float32Array(SKY_W));
    for (let x = 0; x < SKY_W; x++) {
      const u = x / SKY_W;
      const edge = Math.pow(Math.abs(u - 0.63), 1.5) * 0.48;
      for (let j = 0; j < 5; j++) {
        const rough = vapor(u * 10, 18 * j) + 0.23 * vapor(u * 42, j * 5) + 0.06 * rand();
        ridges[j][x] = 0.71 + 0.034 * j - (rough - 0.6) * 0.215 - edge * (0.45 + 0.25 * Math.sin(j * 4));
      }
    }

    const exposures = keys.map((k) => {
      const skyC = makeCanvas(SKY_W, SKY_H);
      const discC = makeCanvas(side, side);
      const skyCtx = skyC.getContext('2d');
      const discCtx = discC.getContext('2d');
      const skyImg = skyCtx.createImageData(SKY_W, SKY_H);
      const discImg = discCtx.createImageData(side, side);
      const cx = Math.round(LIGHTS[k].sun[0] * SKY_W);
      const cy = Math.round(LIGHTS[k].sun[1] * SKY_H);
      return {
        key: k,
        cfg: LIGHTS[k],
        skyC,
        skyCtx,
        skyImg,
        skyU32: new Uint32Array(skyImg.data.buffer),
        discC,
        discCtx,
        discImg,
        discU32: new Uint32Array(discImg.data.buffer),
        cx,
        cy,
        // Bottom-up world coordinates scaled to 1280x800
        worldCenter: [(cx / SKY_W) * W, ((SKY_H - cy) / SKY_H) * H],
      };
    });

    for (let y = 0; y < SKY_H; y++) {
      const v = y / SKY_H;
      const water = v > 0.836;
      const ripple = rand() - 0.5;
      const rowOff = y * SKY_W;
      for (let x = 0; x < SKY_W; x++) {
        const u = x / SKY_W;
        const z = water ? 1.672 - v + ripple * 0.03 + 0.023 * noise(u * 65, v * 400) : v;
        const warp = noise(u * 4, z * 6);
        const n = vapor(u * 5 + warp, z * 22 + warp * 2 + u * 2);
        const fine = vapor(u * 12, z * 105 + warp * 3);
        const cloud = unit((n + fine * 0.25 - 0.59) * 4.4) * unit((0.73 - z) * 3);
        const dust = (rand() - 0.5) * 7;

        let layer = -1;
        for (let k = 0; k < 5; k++) {
          if (v > ridges[k][x]) layer = k;
        }
        const mistBase = layer >= 0 ? 0.56 - layer * 0.13 + Math.max(0, z - ridges[layer][x]) * 0.68 : 0;
        const t1 = unit(z * 1.96);
        const t2 = unit((z - 0.46) * 3.25);
        const vFade = unit((v - 0.82) * 5.4) * 0.94 + unit((0.19 - v) * 4) * 0.72;

        for (let eIdx = 0; eIdx < exposures.length; eIdx++) {
          const ex = exposures[eIdx];
          const cfg = ex.cfg;
          const dx = (u - cfg.sun[0]) * 1.6;
          const d = Math.hypot(dx, z - cfg.sun[1]);
          const glow = Math.exp(-d * 5.8) + 0.52 * Math.exp(-d * 19);
          const disc = unit((0.083 - d) * 850);

          let r = cfg.top[0] + (cfg.mid[0] - cfg.top[0]) * t1;
          let g = cfg.top[1] + (cfg.mid[1] - cfg.top[1]) * t1;
          let b = cfg.top[2] + (cfg.mid[2] - cfg.top[2]) * t1;

          r = r + (cfg.low[0] - r) * t2;
          g = g + (cfg.low[1] - g) * t2;
          b = b + (cfg.low[2] - b) * t2;

          const fMul = glow + 0.09 * (fine - 0.5);
          r += cfg.fire[0] * fMul;
          g += cfg.fire[1] * fMul;
          b += cfg.fire[2] * fMul;

          const sMul = glow + fine * 0.46;
          const sr = cfg.top[0] + cfg.fire[0] * sMul;
          const sg = cfg.top[1] + cfg.fire[1] * sMul;
          const sb = cfg.top[2] + cfg.fire[2] * sMul;

          if (disc > 0 && layer < 0 && !water) {
            const x0 = x - ex.cx + halfSide;
            const y0 = y - ex.cy + halfSide;
            if (x0 >= 0 && x0 < side && y0 >= 0 && y0 < side) {
              const cm = cloud * 0.75;
              const dr = clamp(Math.round(255 + (sr - 255) * cm), 0, 255);
              const dg = clamp(Math.round(249 + (sg - 249) * cm), 0, 255);
              const db = clamp(Math.round(212 + (sb - 212) * cm), 0, 255);
              const da = clamp(Math.round(255 * disc), 0, 255);
              ex.discU32[y0 * side + x0] = dr | (dg << 8) | (db << 16) | (da << 24);
            }
          }

          const cMix = cloud * 0.42;
          r += (sr - r) * cMix;
          g += (sg - g) * cMix;
          b += (sb - b) * cMix;

          if (layer >= 0) {
            const lr = cfg.low[0] + cfg.fire[0] * glow;
            const lg = cfg.low[1] + cfg.fire[1] * glow;
            const lb = cfg.low[2] + cfg.fire[2] * glow;
            const m = unit(mistBase);
            r = cfg.dark[0] + (lr - cfg.dark[0]) * m;
            g = cfg.dark[1] + (lg - cfg.dark[1]) * m;
            b = cfg.dark[2] + (lb - cfg.dark[2]) * m;
          }

          r += (cfg.dark[0] - r) * vFade + dust;
          g += (cfg.dark[1] - g) * vFade + dust;
          b += (cfg.dark[2] - b) * vFade + dust;

          const pr = clamp(r | 0, 0, 255);
          const pg = clamp(g | 0, 0, 255);
          const pb = clamp(b | 0, 0, 255);
          ex.skyU32[rowOff + x] = pr | (pg << 8) | (pb << 16) | 0xff000000;
        }
      }
    }

    for (const ex of exposures) {
      ex.skyCtx.putImageData(ex.skyImg, 0, 0);
      ex.discCtx.putImageData(ex.discImg, 0, 0);
    }
    return exposures;
  }

  function buildCirrus() {
    const cw = 640;
    const ch = 231;
    const c = makeCanvas(cw, ch);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(cw, ch);
    const u32 = new Uint32Array(img.data.buffer);
    for (let y = 0; y < ch; y++) {
      const v = y / ch;
      const sv = Math.sin(v * Math.PI);
      for (let x = 0; x < cw; x++) {
        const u = x / cw;
        const z = 15 * v + Math.sin(u * TAU) * 0.57;
        const n = (1 - u) * vapor(u * 6, z) + u * vapor((u - 1) * 6, z);
        const a = Math.round(90 * unit((n - 0.44) * 3.6) * sv);
        u32[y * cw + x] = 0xffffff | (a << 24);
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // Landscape tiles (Sky.swift `landscape(.late, near:)`)
  // Bottom-up logic mapped into top-down canvas (h = 384).
  function buildLandscape(near) {
    const lw = 2048;
    const lh = 384;
    const c = makeCanvas(lw, lh);
    const ctx = c.getContext('2d');
    const rand = makeRng(21 + (near ? 1 : 0));
    const base = near ? 48.0 : 112.0;
    const shade = [26, 25, 43];
    const rim = [240, 181, 115];

    const tint = (f, alpha = 1) => {
      const t = unit(f);
      const r = Math.round(shade[0] + (rim[0] - shade[0]) * t);
      const g = Math.round(shade[1] + (rim[1] - shade[1]) * t);
      const b = Math.round(shade[2] + (rim[2] - shade[2]) * t);
      return `rgba(${r},${g},${b},${alpha})`;
    };

    const seam = (x, scale) => {
      const u = unit(x / 180);
      return vapor(x * scale, base) * u + vapor((x + lw) * scale, base) * (1 - u);
    };

    ctx.lineCap = 'round';
    const reeds = [];
    const flecks = [];

    for (let i = 0; i < lw; i++) {
      const x = i;
      const hill = seam(x, 0.003) - 0.5;
      const edge = seam(x, 0.064) - 0.5;
      const y = base + hill * 92 + edge * 9;
      const haze = (near ? 0.016 : 0.15) + 0.009 * rand() + edge * 0.024 + hill * 0.085;

      // Hill fill column
      ctx.strokeStyle = tint(haze);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, lh + 2);
      ctx.lineTo(x, lh - y);
      ctx.stroke();

      // Grass texture flecks (batched by slight opacity steps)
      for (let g = 0; g < 10; g++) {
        const d = y * rand();
        flecks.push([x, lh - d, x + 2, lh - (d + 1), haze + 0.18]);
      }

      // Meadow reeds along crest
      const rh = Math.max(2, 22 * (0.4 + hill * 2.6) * rand());
      const tipX = x + rh * 0.24;
      const tipY = y + rh;
      reeds.push([x, lh - (y - 4), tipX, lh - tipY, haze, i % 6 === 0 ? tipY + 3 + 7 * grain[i] : -1]);
    }

    // Batch grass texture strokes into 4 haze buckets for fast init
    ctx.lineWidth = 1;
    for (let bucket = 0; bucket < 4; bucket++) {
      const hVal = (near ? 0.19 : 0.33) + bucket * 0.025;
      ctx.strokeStyle = tint(hVal, 0.22);
      ctx.beginPath();
      for (let k = bucket; k < flecks.length; k += 4) {
        const f = flecks[k];
        ctx.moveTo(f[0], f[1]);
        ctx.lineTo(f[2], f[3]);
      }
      ctx.stroke();
    }

    // Draw reeds
    ctx.lineWidth = 1.25;
    for (let i = 0; i < reeds.length; i++) {
      const r = reeds[i];
      ctx.strokeStyle = tint(r[4]);
      ctx.beginPath();
      ctx.moveTo(r[0], r[1]);
      ctx.lineTo(r[2], r[3]);
      ctx.stroke();
      if (r[5] >= 0) {
        ctx.strokeStyle = tint(r[4] + 0.08);
        ctx.beginPath();
        ctx.moveTo(r[2], r[3]);
        ctx.lineTo(r[2] + 2, lh - r[5]);
        ctx.stroke();
      }
    }
    return c;
  }

  // --- Pale Fledgling pre-rendered sprites (Fledgling.swift) ---
  function buildFledglingSprites() {
    const size = 144; // 72x72 logical scaled 2x
    const render = (phase, look = 0, perched = false) => {
      const c = makeCanvas(size, size);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(size / 2, size / 2);
      ctx.scale(2, -2); // Match CoreGraphics bottom-up 36x36 half-size

      const light = 'rgb(255,247,214)';
      const pearl = 'rgb(222,214,196)';
      const ash = 'rgb(120,115,120)';
      const dusk = 'rgb(54,46,59)';

      // Warm golden halo
      const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 27);
      halo.addColorStop(0, 'rgba(255,212,133,0.28)');
      halo.addColorStop(1, 'rgba(255,247,214,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 27, 0, TAU);
      ctx.fill();

      if (phase !== null) ctx.rotate(-0.27);

      const rand = makeRng(71);
      const plumage = (tx, ty, lx, ly, stops) => {
        ctx.save();
        ctx.clip();
        const grad = ctx.createLinearGradient(tx, ty, lx, ly);
        for (let i = 0; i < stops.length; i++) {
          grad.addColorStop(i / (stops.length - 1), stops[i]);
        }
        ctx.fillStyle = grad;
        ctx.fillRect(-36, -36, 72, 72);
        for (let i = 0; i < 240; i++) {
          const px = 34 * rand() - 19;
          const py = 22 * rand() - 11;
          const isLight = rand() > 0.44;
          const a = 0.06 + 0.16 * rand();
          ctx.strokeStyle = isLight ? `rgba(255,247,214,${a})` : `rgba(54,46,59,${a})`;
          ctx.lineWidth = 0.18 + 0.25 * rand();
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + 0.5 + rand(), py + 0.12 + 0.66 * rand());
          ctx.stroke();
        }
        ctx.restore();
      };

      const wing = (t, far) => {
        const lift = Math.sin(t);
        const lag = Math.sin(t - 0.52);
        const wx = far ? 7 : 2;
        const wy = 4 + 11 * lift;
        const ex = far ? -5 : -17;
        const ey = 2 + 21 * lag;
        ctx.beginPath();
        ctx.moveTo(-6, -1);
        ctx.quadraticCurveTo(7, 2 + 5 * lift, wx, wy);
        ctx.quadraticCurveTo(far ? 6 : -2, 6 + 16 * lift, ex, ey);
        for (let j = 1; j <= 6; j++) {
          const u = j / 6;
          const px = ex + (-9 - ex) * u;
          const py = ey + (-2 - ey) * u;
          ctx.quadraticCurveTo(px + 3, py - lift * 0.9, px, py);
        }
        ctx.closePath();
        plumage(wx, wy, ex, ey, far ? [pearl, ash, dusk] : [light, pearl, ash]);
      };

      if (phase !== null) wing(phase + 0.34, true);

      // Tail
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(-19, -6);
      ctx.lineTo(-18, -8.3);
      ctx.lineTo(-16, -8);
      ctx.lineTo(-17, -9);
      ctx.lineTo(-4, -5);
      ctx.closePath();
      plumage(-6, 0, -14, -9, [pearl, ash, dusk]);

      if (phase === null && perched) {
        ctx.lineWidth = 0.53;
        ctx.strokeStyle = dusk;
        for (const x of [-3, 0]) {
          ctx.beginPath();
          ctx.moveTo(x, -4);
          ctx.lineTo(x - 1, -7);
          ctx.lineTo(x + 1, -10);
          ctx.lineTo(x + 4, -10.4);
          ctx.stroke();
        }
      }

      const pitch = look * 0.91;
      const nx = 6 - look * 1.8;
      const ny = 4 + look * 2;
      const cP = Math.cos(pitch), sP = Math.sin(pitch);
      const cN = Math.cos(pitch + Math.PI / 2), sN = Math.sin(pitch + Math.PI / 2);
      const head = (hx, hy) => [nx + cP * hx + cN * hy, ny + sP * hx + sN * hy];

      const hA = head(-3.4, 2);
      const hB = head(-1, 4.9);
      const hC = head(3.2, 3.7);
      const hD = head(4, 0.9);
      const hE = head(4, -1);
      const hF = head(2.3, -2.1);

      ctx.beginPath();
      ctx.moveTo(-14, -5);
      ctx.bezierCurveTo(-10, -2, -5, 4, hA[0], hA[1]);
      ctx.bezierCurveTo(hB[0], hB[1], hC[0], hC[1], hD[0], hD[1]);
      ctx.quadraticCurveTo(hE[0], hE[1], hF[0], hF[1]);
      ctx.bezierCurveTo(7, -3, 4, -6.8, -3, -6);
      ctx.closePath();
      plumage(nx, ny + 3.4, 4, -6.6, [light, light, pearl, pearl, ash]);

      // Beak
      const b0 = head(3, 1.1);
      const b1 = head(11, -0.32);
      const b2 = head(3.2, -0.74);
      const b3 = head(1.5, -0.95);
      ctx.beginPath();
      ctx.moveTo(b0[0], b0[1]);
      ctx.lineTo(b1[0], b1[1]);
      ctx.lineTo(b2[0], b2[1]);
      ctx.lineTo(b3[0], b3[1]);
      ctx.closePath();
      ctx.fillStyle = dusk;
      ctx.fill();

      const b4 = head(3.2, 0.9);
      const b5 = head(10, -0.25);
      ctx.beginPath();
      ctx.moveTo(b4[0], b4[1]);
      ctx.lineTo(b5[0], b5[1]);
      ctx.lineWidth = 0.31;
      ctx.strokeStyle = pearl;
      ctx.stroke();

      if (phase !== null) {
        wing(phase, false);
      } else {
        ctx.beginPath();
        ctx.moveTo(-15, -5.6);
        ctx.bezierCurveTo(-10, -2, -6, 4.1, 1, 2.1);
        ctx.quadraticCurveTo(3, -4.6, -15, -5.6);
        plumage(-2, 2.7, -5, -5.3, [light, pearl, ash, pearl]);
      }

      ctx.restore();
      return c;
    };

    const flightFrames = [];
    for (let i = 0; i < 12; i++) {
      flightFrames.push(render((i / 12) * TAU, 0, false));
    }
    const perched = render(null, 0.48, true);
    return { flightFrames, perched };
  }

  // --- BirdBatch Sparse Alpha-Mask Atlas (BirdBatch.swift) ---
  function buildBirdAtlas() {
    const side = 16;
    const scales = [4.2, 5.6, 7.8, 10.8, 13.0];
    const headings = 24;
    const frames = 12;
    const subpixels = 4;
    // Pack into one sheet: 24 headings across (384px) x (4*5*12 = 240 rows => 3840px)
    const sheetW = headings * side;
    const sheetH = subpixels * scales.length * frames * side;
    const c = makeCanvas(sheetW, sheetH);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, sheetW, sheetH);
    ctx.fillStyle = '#fff';

    for (let offset = 0; offset < subpixels; offset++) {
      const subX = 8 + (offset % 2) * 0.5;
      const subY = 8 + ((offset >> 1) & 1) * 0.5;
      for (let sIdx = 0; sIdx < scales.length; sIdx++) {
        const span = scales[sIdx];
        for (let fIdx = 0; fIdx < frames; fIdx++) {
          const phase = (fIdx * TAU) / frames;
          const beat = Math.sin(phase);
          const tip = Math.sin(phase - 0.52);
          const halfSpan = 0.5 - 0.14 * Math.abs(beat);
          const row = ((offset * scales.length + sIdx) * frames + fIdx) * side;

          for (let hIdx = 0; hIdx < headings; hIdx++) {
            const col = hIdx * side;
            ctx.save();
            ctx.translate(col + subX, row + subY);
            ctx.rotate((hIdx * TAU) / headings);
            ctx.scale(span, span);
            ctx.beginPath();
            ctx.moveTo(0.35, 0);
            for (const sign of [1, -1]) {
              ctx.lineTo(0.12, 0.09 * sign);
              ctx.lineTo(0.15 + beat * 0.05, 0.24 * sign);
              ctx.lineTo(-0.12 + tip * 0.21, halfSpan * sign);
              ctx.lineTo(-0.14, 0.18 * sign);
              ctx.lineTo(-0.1, 0.07 * sign);
              ctx.lineTo(-0.38, 0.06 * sign);
              if (sign > 0) {
                ctx.closePath();
                ctx.moveTo(0.35, 0);
              }
            }
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(0.005, 0, 0.295, 0.076, 0, 0, TAU);
            ctx.fill();
            ctx.restore();
          }
        }
      }
    }

    const data = ctx.getImageData(0, 0, sheetW, sheetH).data;
    const totalMasks = subpixels * scales.length * headings * frames;
    const atlas = new Array(totalMasks);

    for (let offset = 0; offset < subpixels; offset++) {
      for (let sIdx = 0; sIdx < scales.length; sIdx++) {
        for (let fIdx = 0; fIdx < frames; fIdx++) {
          const row = ((offset * scales.length + sIdx) * frames + fIdx) * side;
          for (let hIdx = 0; hIdx < headings; hIdx++) {
            const col = hIdx * side;
            const dxs = [];
            const dys = [];
            const covs = [];
            for (let py = 0; py < side; py++) {
              const imgRow = (row + py) * sheetW;
              for (let px = 0; px < side; px++) {
                const cov = data[(imgRow + col + px) * 4];
                if (cov > 0) {
                  dxs.push(px);
                  dys.push(py);
                  covs.push(cov);
                }
              }
            }
            const maskIdx = ((offset * scales.length + sIdx) * headings + hIdx) * frames + fIdx;
            const lenM = dxs.length;
            const packed = new Uint32Array(lenM);
            for (let k = 0; k < lenM; k++) {
              // Pack (dy * W + dx) in lower 24 bits, coverage in upper 8 bits
              packed[k] = ((dys[k] * W + dxs[k]) & 0xffffff) | (covs[k] << 24);
            }
            atlas[maskIdx] = packed;
          }
        }
      }
    }
    return atlas;
  }

  // --- Spatial Grid & 7-Nearest-Neighbour Search (Neighbours.swift) ---
  class BirdGrid {
    constructor(count) {
      this.gw = 160;
      this.gh = 100;
      this.heads = new Int32Array(this.gw * this.gh);
      this.next = new Int32Array(count);
      // Pre-allocated max-heap of 7
      this.heapIdx = new Int32Array(8);
      this.heapDist = new Float32Array(8);
    }

    rebuild(px, py, lost, count) {
      this.heads.fill(-1);
      const gw = this.gw;
      const gh = this.gh;
      for (let i = 0; i < count; i++) {
        if (lost[i]) continue;
        let cx = (px[i] * 0.125) | 0;
        let cy = (py[i] * 0.125) | 0;
        if (cx < 0) cx = 0;
        else if (cx >= gw) cx = gw - 1;
        if (cy < 0) cy = 0;
        else if (cy >= gh) cy = gh - 1;
        const k = cx + cy * gw;
        this.next[i] = this.heads[k];
        this.heads[k] = i;
      }
    }

    nearest(i, px, py) {
      const pxi = px[i];
      const pyi = py[i];
      let x = (pxi * 0.125) | 0;
      let y = (pyi * 0.125) | 0;
      const gw = this.gw;
      const gh = this.gh;
      if (x < 0) x = 0;
      else if (x >= gw) x = gw - 1;
      if (y < 0) y = 0;
      else if (y >= gh) y = gh - 1;

      const hIdx = this.heapIdx;
      const hDist = this.heapDist;
      for (let k = 0; k < 8; k++) {
        hIdx[k] = -1;
        hDist[k] = 1e30;
      }

      const heads = this.heads;
      const next = this.next;
      const consider = (j, distSq) => {
        if (distSq >= hDist[0]) return;
        let slot = 0;
        while (slot < 3) {
          const left = slot * 2 + 1;
          const child = hDist[left] > hDist[left + 1] ? left : left + 1;
          if (hDist[child] <= distSq) break;
          hIdx[slot] = hIdx[child];
          hDist[slot] = hDist[child];
          slot = child;
        }
        hIdx[slot] = j;
        hDist[slot] = distSq;
      };

      const scan = (cx, cy) => {
        let j = heads[cx + cy * gw];
        while (j >= 0) {
          if (j !== i) {
            const dx = px[j] - pxi;
            const dy = py[j] - pyi;
            consider(j, dx * dx + dy * dy);
          }
          j = next[j];
        }
      };

      let ring = 0;
      while (true) {
        const left = x - ring < 0 ? 0 : x - ring;
        const right = x + ring >= gw ? gw - 1 : x + ring;
        const bottom = y - ring < 0 ? 0 : y - ring;
        const top = y + ring >= gh ? gh - 1 : y + ring;
        for (let row = bottom; row <= top; row++) {
          if (Math.abs(row - y) === ring) {
            for (let col = left; col <= right; col++) scan(col, row);
          } else {
            if (x >= ring) scan(left, row);
            if (x + ring < gw) scan(right, row);
          }
        }
        let edge = 1e15;
        if (left > 0) edge = Math.min(edge, pxi - left * 8);
        if (right + 1 < gw) edge = Math.min(edge, (right + 1) * 8 - pxi);
        if (bottom > 0) edge = Math.min(edge, pyi - bottom * 8);
        if (top + 1 < gh) edge = Math.min(edge, (top + 1) * 8 - pyi);
        if (edge * edge >= hDist[0] || ring > 45) return;
        ring++;
      }
    }
  }

  // --- Flock Simulation (Flock.swift & Mood.swift) ---
  class Flock {
    constructor(count) {
      this.count = count;
      this.px = new Float32Array(count);
      this.py = new Float32Array(count);
      this.vx = new Float32Array(count);
      this.vy = new Float32Array(count);
      this.nextVx = new Float32Array(count);
      this.nextVy = new Float32Array(count);
      this.panic = new Float32Array(count);
      this.nextPanic = new Float32Array(count);
      this.gold = new Float32Array(count);
      this.nextGold = new Float32Array(count);
      this.lastWave = new Int32Array(count);
      this.lit = new Int32Array(count);
      this.depth = new Float32Array(count);
      this.wPhase = new Float32Array(count);
      this.wFreq = new Float32Array(count);
      this.scatX = new Float32Array(count);
      this.scatY = new Float32Array(count);
      this.hasTarget = new Uint8Array(count);
      this.tx = new Float32Array(count);
      this.ty = new Float32Array(count);
      this.lost = new Uint8Array(count);
      this.scattering = new Uint8Array(count);

      this.grid = new BirdGrid(count);
      this.time = 0;
      this.phase = 0;
      this.roostX = 640;
      this.roostY = 468;
      this.wave = 0;
      this.waveDirX = 0;
      this.waveDirY = 0;
      this.cooldown = 0;
      this.saveCount = 0;

      // Mood defaults (Mood.swift)
      this.mood = {
        speed: 1.0,
        spacing: 5.2,
        cohesion: 1.0,
        turn: 1.0,
        frequency: 1.35,
        altitude: 58.0,
        warmth: 0.08,
        closeness: 0.45,
        gather: 0,
        divide: 0,
        alarm: 0,
        wrap: 0,
        bloom: 0,
      };
      this.moodTarget = null;
      this.moodStart = { ...this.mood };
      this.moodElapsed = 3.0;

      this.initBirds();
    }

    initBirds() {
      const rand = makeRng(164);
      this.time = 0;
      this.phase = 0;
      this.wave = 0;
      this.saveCount = 0;
      this.cooldown = 0;
      this.lost.fill(0);
      this.panic.fill(0);
      this.gold.fill(0);
      this.lastWave.fill(0);
      this.lit.fill(0);
      this.hasTarget.fill(0);
      this.scattering.fill(0);

      for (let i = 0; i < this.count; i++) {
        const angle = rand() * TAU;
        const r = rand();
        const scaleR = Math.sqrt(r) * (0.85 + 0.55 * Math.pow(r, 7));
        const dx = Math.cos(angle) * scaleR;
        const dy = Math.sin(angle) * scaleR;
        const x = dx * 243;
        const y = dy * (74 + 21 * dx) + 42 * Math.sin(x * 0.016);
        this.px[i] = this.roostX + x;
        this.py[i] = this.roostY + y;
        this.vx[i] = 85 - 0.25 * y;
        this.vy[i] = 27 * Math.sin(x * 0.018) + rand() * 18;
        this.depth[i] = rand();
        this.wPhase[i] = rand() * TAU;
        this.wFreq[i] = 4.6 + rand() * 1.8;
        const sa = rand() * TAU;
        const sr = Math.sqrt(rand());
        this.scatX[i] = Math.cos(sa) * sr;
        this.scatY[i] = Math.sin(sa) * sr;
      }
    }

    setMood(name) {
      if (this.moodTarget === name) return;
      this.moodTarget = name;
      this.moodStart = { ...this.mood };
      this.moodElapsed = 0;
    }

    advanceMood(dt) {
      if (this.moodElapsed >= 3) return;
      this.moodElapsed += dt;
      const t = ease(this.moodElapsed / 3);
      const presets = {
        tenderness: {
          speed: 0.62, spacing: 5.3, cohesion: 0.85, turn: 0.7, frequency: 1.2,
          altitude: 0, warmth: 0.72, closeness: 1, gather: 0, divide: 0, alarm: 0, wrap: 1, bloom: 0,
        },
        joy: {
          speed: 1.35, spacing: 6.1, cohesion: 0.8, turn: 1.1, frequency: 1.5,
          altitude: 40, warmth: 1, closeness: 0.9, gather: 0, divide: 0, alarm: 0, wrap: 0, bloom: 1,
        },
        default: {
          speed: 1.0, spacing: 5.2, cohesion: 1.0, turn: 1.0, frequency: 1.35,
          altitude: 58.0, warmth: 0.08, closeness: 0.45, gather: 0, divide: 0, alarm: 0, wrap: 0, bloom: 0,
        },
      };
      const target = presets[this.moodTarget] || presets.default;
      for (const k in this.mood) {
        this.mood[k] = this.moodStart[k] + (target[k] - this.moodStart[k]) * t;
      }
    }

    assignInk(ink) {
      this.hasTarget.fill(0);
      for (let i = 0; i < ink.formations.length; i++) {
        const f = ink.formations[i];
        const leadX = f.vx * 0.14;
        const leadY = f.vy * 0.14;
        for (let k = 0; k < f.slots.length; k++) {
          const slot = f.slots[k];
          const pxk = f.path[k].x + leadX;
          const pyk = f.path[k].y + leadY;
          for (let s = 0; s < slot.length; s++) {
            const b = slot[s];
            this.hasTarget[b] = 1;
            this.tx[b] = pxk + this.scatX[b] * 12;
            this.ty[b] = pyk + this.scatY[b] * 12;
          }
        }
      }

      // Apply sudden impulse once when a bird enters scattered state
      const nowScat = new Uint8Array(this.count);
      for (let g = 0; g < ink.scattered.length; g++) {
        const birds = ink.scattered[g].birds;
        for (let s = 0; s < birds.length; s++) {
          const b = birds[s];
          nowScat[b] = 1;
          if (!this.scattering[b]) {
            this.vx[b] = this.scatX[b] * 450;
            this.vy[b] = this.scatY[b] * 450;
          }
        }
      }
      this.scattering.set(nowScat);
    }

    ignite(pointX, pointY) {
      let nearest = -1;
      let bestDist = Infinity;
      for (let i = 0; i < this.count; i++) {
        if (this.lost[i]) continue;
        const dx = pointX - this.px[i];
        const dy = pointY - this.py[i];
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDist) {
          bestDist = d2;
          nearest = i;
        }
      }
      if (nearest < 0) return;
      const nx = this.px[nearest];
      const ny = this.py[nearest];
      for (let i = 0; i < this.count; i++) {
        if (this.lost[i]) continue;
        const dx = this.px[i] - nx;
        const dy = this.py[i] - ny;
        if (dx * dx + dy * dy < 24 * 24) {
          this.gold[i] = 1;
          this.lit[i] = this.saveCount;
        }
      }
    }

    excite(predator, dt) {
      this.cooldown -= dt;
      if (this.cooldown > 0 || !predator) return;
      let nearest = -1;
      let distSq = Infinity;
      for (let i = 0; i < this.count; i++) {
        if (this.lost[i]) continue;
        const dx = this.px[i] - predator.x;
        const dy = this.py[i] - predator.y;
        const r = dx * dx + dy * dy;
        if (r < distSq) {
          distSq = r;
          nearest = i;
        }
      }
      if (nearest < 0 || distSq >= 140 * 140) return;
      this.wave += 1;
      const ax = distSq > 1 ? this.px[nearest] - predator.x : this.roostX - predator.x;
      const ay = distSq > 1 ? this.py[nearest] - predator.y : this.roostY - predator.y;
      const al = Math.max(1, Math.hypot(ax, ay));
      this.waveDirX = ax / al;
      this.waveDirY = ay / al;
      const nx = this.px[nearest];
      const ny = this.py[nearest];
      for (let i = 0; i < this.count; i++) {
        const dx = this.px[i] - nx;
        const dy = this.py[i] - ny;
        if (dx * dx + dy * dy < 26 * 26) {
          this.panic[i] = 1;
          this.lastWave[i] = this.wave;
        }
      }
      this.cooldown = 2.3;
    }

    step(dt, flight) {
      if (dt <= 0) return;
      this.assignInk(flight.ink);
      if (flight.saves !== this.saveCount) {
        this.saveCount = flight.saves;
        if (this.saveCount > 0) this.ignite(flight.flashX, flight.flashY);
        else this.lit.fill(0);
      }
      if (flight.mode === 'home') this.setMood('joy');
      else if (flight.perching > 0) this.setMood('tenderness');
      else this.setMood(null);

      this.advanceMood(dt);
      this.time += dt;
      const m = this.mood;
      this.phase += dt * m.frequency;

      // Mean center
      let sumX = 0, sumY = 0, alive = 0;
      for (let i = 0; i < this.count; i++) {
        if (this.lost[i]) continue;
        sumX += this.px[i];
        sumY += this.py[i];
        alive++;
      }
      if (alive < 8) return;
      const meanX = sumX / alive;
      const meanY = sumY / alive;

      // Flow parameters (Flock.swift `Flow`)
      const birdX = flight.flockCenterX;
      const birdY = flight.flockCenterY;
      const driftX = 154 * Math.sin(this.time * 0.77);
      const driftY = 58 * Math.sin(this.time * 1.04);
      const centerX = birdX + driftX * (1 - m.closeness);
      const centerY = birdY + driftY * (1 - m.closeness) + m.altitude - m.gather * 95 * Math.exp(-this.time * 0.55);
      this.roostX = centerX;
      this.roostY = centerY;

      const sheet = Math.sin(this.phase * 0.84);
      const round = Math.max(m.wrap, m.alarm);
      const opening = m.bloom * 0.38;
      const stretch = 0.44 + 0.68 * sheet + opening;
      const spread = (stretch * (1 - m.gather) + 0.56 * m.gather) * (1 - round);
      const fork = unit(1.7 * Math.sin(this.phase * 0.56 - 1.3) - 0.7);
      const unified = Math.max(round, m.gather, m.bloom);
      const split = Math.max(m.divide * (0.7 + 0.3 * Math.cos(this.phase)), fork * (1 - unified));
      const spin = m.wrap * 0.58 + m.alarm * 0.65 + m.bloom * 0.68;
      const bank = Math.cos(this.phase * 0.72) * (1 - round) * (1 - 0.65 * m.gather - 0.62 * m.bloom);
      const flatten = 1 - round;
      const reach = 235 + 95 * spread + 70 * m.bloom;
      const bloomOpen = 0.5 + 0.5 * Math.sin(this.phase * 0.76);
      const bloomReach = 170 + bloomOpen * 390;

      this.grid.rebuild(this.px, this.py, this.lost, this.count);
      const predator = flight.attacks.length > 0 ? flight.attacks[0].body : null;
      this.excite(predator, dt);

      const hIdx = this.grid.heapIdx;
      const px = this.px, py = this.py, vx = this.vx, vy = this.vy;
      const nextVx = this.nextVx, nextVy = this.nextVy;
      const panic = this.panic, nextPanic = this.nextPanic;
      const gold = this.gold, nextGold = this.nextGold;
      const lastWave = this.lastWave, lit = this.lit;
      const depth = this.depth;
      const minSpd = 36 * m.speed;
      const maxSpd = 244 * m.speed;

      for (let i = 0; i < this.count; i++) {
        if (this.lost[i]) continue;
        this.grid.nearest(i, px, py);

        const pxi = px[i], pyi = py[i], vxi = vx[i], vyi = vy[i];
        let cx = 0, cy = 0, hx = 0, hy = 0, sepX = 0, sepY = 0;
        let signal = 0;
        let gleam = false;

        for (let k = 0; k < 7; k++) {
          const j = hIdx[k];
          if (j < 0) continue;
          if (this.saveCount > 0 && lit[j] === this.saveCount && gold[j] > 0.48) gleam = true;
          const dx = px[j] - pxi;
          const dy = py[j] - pyi;
          const r2 = dx * dx + dy * dy;
          const r = r2 > 0.25 ? Math.sqrt(r2) : 0.5;
          const spacing = m.spacing * (0.86 + depth[j] * 0.28);
          if (r < spacing) {
            const push = (spacing - r) / (r * r);
            sepX -= dx * push;
            sepY -= dy * push;
          }
          cx += dx;
          cy += dy;
          hx += vx[j] - vxi;
          hy += vy[j] - vyi;
          if (lastWave[j] === this.wave && panic[j] <= 0.992 && panic[j] > signal) {
            signal = panic[j];
          }
        }

        nextGold[i] = gleam && lit[i] !== this.saveCount ? 1 : Math.max(0, gold[i] - dt * 3.6);
        const triggered = lastWave[i] !== this.wave && signal > 0.93;
        const active = triggered ? 1 : Math.max(0, panic[i] - dt * 0.52);
        nextPanic[i] = active;
        const startle = active > 0.91 ? (active - 0.91) * 12500 : 0;

        const locX = sepX * 490 + cx * (m.cohesion * 2.0) + hx * m.turn + this.waveDirX * startle;
        const locY = sepY * 490 + cy * (m.cohesion * 2.0) + hy * m.turn + this.waveDirY * startle;

        if (this.hasTarget[i]) {
          const spX = (this.tx[i] - pxi) * 106 - vxi * 17;
          const spY = (this.ty[i] - pyi) * 106 - vyi * 17;
          let nvx = vxi + (spX + locX * 0.12) * dt;
          let nvy = vyi + (spY + locY * 0.12) * dt;
          const spd = Math.hypot(nvx, nvy);
          if (spd < 0.0001) {
            nvx = 12;
            nvy = 0;
          } else {
            const cl = clamp(spd, 12, 850) / spd;
            nvx *= cl;
            nvy *= cl;
          }
          nextVx[i] = nvx;
          nextVy[i] = nvy;
        } else {
          const sx = this.scatX[i];
          const sy = this.scatY[i];
          const s2 = sx * sx + sy * sy;
          const edge = Math.pow(s2, 6);
          const fMul = 106 * edge;
          const dx = pxi - centerX - sx * fMul;
          const dy = pyi - centerY - sy * fMul;
          const edgeNorm = dx / reach;
          const ripple = Math.sin(dx * 0.014 - this.phase);
          const echo = m.divide * Math.sin(dx * 0.022 + this.phase);
          const lift = ((110 - 46 * m.gather) * ripple + 90 * echo + bank * dx * 0.56) * flatten;

          let flowVx = -dx * (0.38 - 0.61 * spread + edgeNorm * edgeNorm * 0.74);
          let flowVy = lift - dy * (0.56 + flatten * 0.67);
          flowVx += split * 175 * clamp(dx / 42, -1, 1) + dy * bank * 0.94 - dy * spin;
          flowVy += dx * spin;

          if (m.bloom > 0) {
            const rx = dx + centerX - meanX;
            const ry = dy + centerY - meanY;
            const rad = Math.hypot(rx * 0.4, ry);
            const turnB = 1.05 - 0.002 * Math.min(340, rad);
            const stretchB = rx * (1.34 - 1.34 * Math.pow(rx / bloomReach, 2));
            const liftB = Math.sin(rx * 0.009 - this.phase * 0.7) * 110;
            const bvx = stretchB - 2.35 * ry * turnB + (centerX - meanX) * 0.85;
            const bvy = liftB - 1.45 * ry + 0.42 * rx * turnB + (centerY - meanY) * 0.85;
            flowVx += (bvx - flowVx) * m.bloom;
            flowVy += (bvy - flowVy) * m.bloom;
          }

          if (m.wrap > 0) {
            const rad = Math.hypot(dx, dy);
            const hollow = Math.max(0, m.wrap * 110 - rad);
            if (hollow > 0) {
              const invR = hollow * 2.2 / Math.max(1, rad);
              flowVx += dx * invR;
              flowVy += dy * invR;
            }
          }

          // Keep flock above meadow and below top edge
          flowVy += Math.max(0, 218 - pyi) * 4 - Math.max(0, pyi - 628) * 4;
          flowVx += Math.max(0, 110 - pxi) * 4 - Math.max(0, pxi - 1170) * 4;

          const spdMul = m.speed * 3.6;
          const driveX = flowVx * spdMul - vxi * 3.6;
          const driveY = flowVy * spdMul - vyi * 3.6;
          const locW = 1 - 0.65 * edge;
          const fx = driveX * m.turn + locX * locW;
          const fy = driveY * m.turn + locY * locW;

          let nvx = vxi + fx * dt;
          let nvy = vyi + fy * dt;
          const spd = Math.hypot(nvx, nvy);
          if (spd < 0.0001) {
            nvx = minSpd;
            nvy = 0;
          } else {
            const cl = clamp(spd, minSpd, maxSpd) / spd;
            nvx *= cl;
            nvy *= cl;
          }
          nextVx[i] = nvx;
          nextVy[i] = nvy;
        }
      }

      // Swap buffers & integrate
      this.vx = nextVx; this.nextVx = vx;
      this.vy = nextVy; this.nextVy = vy;
      this.panic = nextPanic; this.nextPanic = panic;
      this.gold = nextGold; this.nextGold = gold;

      const cvx = this.vx, cvy = this.vy, cPanic = this.panic, cGold = this.gold;
      for (let i = 0; i < this.count; i++) {
        if (this.lost[i]) continue;
        if (cGold[i] === 1) lit[i] = this.saveCount;
        if (cPanic[i] === 1) lastWave[i] = this.wave;
        px[i] += cvx[i] * dt;
        py[i] += cvy[i] * dt;
      }
    }
  }

  // --- BirdBatch Canvas Renderer ---
  class BirdBatch {
    constructor(atlas) {
      this.atlas = atlas;
      this.canvas = makeCanvas(W, H);
      this.ctx = this.canvas.getContext('2d');
      this.img = this.ctx.createImageData(W, H);
      this.u32 = new Uint32Array(this.img.data.buffer);
    }

    render(flock) {
      const buf = this.u32;
      buf.fill(0);
      const count = flock.count;
      const px = flock.px, py = flock.py, vx = flock.vx, vy = flock.vy;
      const depth = flock.depth, panic = flock.panic, gold = flock.gold;
      const wPhase = flock.wPhase, wFreq = flock.wFreq, lost = flock.lost;
      const m = flock.mood;
      const time = flock.time, phase = flock.phase, roostX = flock.roostX;
      const atlas = this.atlas;
      const wMax = W - 16;
      const hMax = H - 16;

      for (let i = 0; i < count; i++) {
        if (lost[i]) continue;
        const bx = px[i], by = py[i];
        if (bx < 7 || by < 7 || bx > 1273 || by > 793) continue;

        const rx = Math.round(bx * 2);
        const ry = Math.round((800 - by) * 2);
        const x = (rx >> 1) - 8;
        const y = (ry >> 1) - 8;
        if (x < 0 || x > wMax || y < 0 || y > hMax) continue;

        const subpixel = (rx & 1) + 2 * (ry & 1);
        const d = depth[i];
        const alarm = unit((panic[i] - 0.86) * 12);
        const size = d < 0.45 ? 0 : d < 0.78 ? 1 : d < 0.93 ? 2 : 3;
        const scale = Math.min(4, size + Math.round(alarm * 2));

        const vxi = vx[i], vyi = vy[i];
        const heading = ((Math.round((-Math.atan2(vyi, vxi) * 24) / TAU) % 24) + 24) % 24;
        const frame = (Math.floor(12 * (time * wFreq[i] + wPhase[i] / TAU)) % 12 + 12) % 12;

        // Bird color (BirdBatch.swift `ink`)
        const vLen = Math.hypot(vxi, vyi) || 1;
        const bank = vyi / vLen;
        const tilt = Math.sin(time * wFreq[i] * TAU + wPhase[i]);
        const facet = unit(0.64 * bank + 0.32 * tilt + 0.42 * d + 0.19);
        const sunSin = Math.max(0, Math.sin((bx - roostX) * 0.012 - phase * 1.4));
        const sun = sunSin * (1 - m.bloom) + facet * m.bloom;
        const light = Math.max(unit(gold[i] * 1.45), unit(m.warmth * sun * sun));
        const baseMul = 1 - alarm;
        const br = 15 * baseMul;
        const bg = 18 * baseMul;
        const bb = 33 * baseMul;
        const cr = (br + (255 - br) * light) | 0;
        const cg = (bg + (211 - bg) * light) | 0;
        const cb = (bb + (136 - bb) * light) * 1 | 0;
        const alpha = (188 + d * 62 + alarm * 5) | 0;

        const base = x + y * W;
        const mask = atlas[((subpixel * 5 + scale) * 24 + heading) * 12 + frame];
        const mLen = mask.length;

        for (let k = 0; k < mLen; k++) {
          const entry = mask[k];
          const pos = base + (entry & 0xffffff);
          const cov = entry >>> 24;
          const a = ((cov * alpha + 127) / 255) | 0;
          if (a === 0) continue;
          const old = buf[pos];
          if (old === 0) {
            buf[pos] = cr | (cg << 8) | (cb << 16) | (a << 24);
          } else {
            const dstA = old >>> 24;
            const invA = 255 - a;
            const w1 = a * 255;
            const w2 = dstA * invA;
            const denom = w1 + w2;
            const newA = (a + ((dstA * invA + 127) / 255)) | 0;
            const dr = old & 255;
            const dg = (old >>> 8) & 255;
            const db = (old >>> 16) & 255;
            const or = ((cr * w1 + dr * w2) / denom) | 0;
            const og = ((cg * w1 + dg * w2) / denom) | 0;
            const ob = ((cb * w1 + db * w2) / denom) | 0;
            buf[pos] = or | (og << 8) | (ob << 16) | (newA << 24);
          }
        }
      }

      this.ctx.putImageData(this.img, 0, 0);
      return this.canvas;
    }
  }

  // --- Geometry & Gesture Classifier (Gesture.swift: wall, ring, arrow + ribbon fallback) ---
  function arcLength(path) {
    let total = 0;
    for (let i = 1; i < path.length; i++) {
      total += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
    }
    return total;
  }

  function extentOf(path) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < path.length; i++) {
      const p = path[i];
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return { x: maxX - minX, y: maxY - minY, midX: (minX + maxX) * 0.5, midY: (minY + maxY) * 0.5 };
  }

  function sampled(path, count) {
    if (path.length === 0) return [];
    const dist = [0];
    for (let i = 1; i < path.length; i++) {
      dist.push(dist[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
    }
    const total = dist[dist.length - 1];
    if (total <= 0) return Array.from({ length: count }, () => ({ x: path[0].x, y: path[0].y }));
    const out = new Array(count);
    let j = 1;
    for (let i = 0; i < count; i++) {
      const d = (total * i) / (count - 1);
      while (j < dist.length - 1 && dist[j] < d) j++;
      const seg = Math.max(1e-5, dist[j] - dist[j - 1]);
      const t = (d - dist[j - 1]) / seg;
      out[i] = {
        x: path[j - 1].x + (path[j].x - path[j - 1].x) * t,
        y: path[j - 1].y + (path[j].y - path[j - 1].y) * t,
      };
    }
    return out;
  }

  function simplified(path, tolerance) {
    if (path.length <= 2) return path;
    const a = path[0];
    const b = path[path.length - 1];
    const ax = b.x - a.x;
    const ay = b.y - a.y;
    const axLen2 = Math.max(1, ax * ax + ay * ay);
    let split = 0;
    let maximum = tolerance;
    for (let i = 1; i < path.length - 1; i++) {
      const dx = path[i].x - a.x;
      const dy = path[i].y - a.y;
      const u = unit((dx * ax + dy * ay) / axLen2);
      const err = Math.hypot(dx - ax * u, dy - ay * u);
      if (err > maximum) {
        maximum = err;
        split = i;
      }
    }
    if (split === 0) return [a, b];
    const left = simplified(path.slice(0, split + 1), tolerance);
    const right = simplified(path.slice(split), tolerance);
    return left.slice(0, -1).concat(right);
  }

  function encloses(path, pt) {
    let winding = 0;
    for (let i = 0; i < path.length; i++) {
      const a = path[i];
      const b = path[(i + 1) % path.length];
      const ax = a.x - pt.x, ay = a.y - pt.y;
      const bx = b.x - pt.x, by = b.y - pt.y;
      winding += Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
    }
    return Math.abs(winding) > Math.PI;
  }

  function angleBetween(ax, ay, bx, by) {
    return Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
  }

  function readGesture(stroke, bird, threats) {
    if (stroke.length < 2) return null;
    const size = extentOf(stroke);
    const clean = simplified(stroke, Math.max(3, Math.max(size.x, size.y) * 0.024));
    if (arcLength(clean) <= 16) return null;
    const path = sampled(clean, 97);
    const shape = classifyThreeShapes(path);
    const isRing = shape === 'ring';
    const nearBird = isRing
      ? encloses(path, bird)
      : path.some((p) => Math.hypot(p.x - bird.x, p.y - bird.y) < H * 0.28);

    // Choose target predator (Gesture.swift)
    let target = null;
    let bestDanger = -Infinity;
    const mid = { x: size.midX, y: size.midY };
    for (let i = 0; i < threats.length; i++) {
      const b = threats[i].body;
      let match = false;
      if (isRing) match = encloses(path, b);
      else if (shape === 'arrow') match = Math.hypot(b.x - mid.x, b.y - mid.y) < 1.4 * H;
      else match = path.some((p) => Math.hypot(p.x - b.x, p.y - b.y) < b.radius + 36);
      if (!match) continue;
      const dx = bird.x - b.x;
      const dy = bird.y - b.y;
      const d = Math.hypot(dx, dy) || 1;
      const dot = (dx * b.vx + dy * b.vy) / d;
      const danger = (b.mass * (1 + Math.max(0, dot))) / d;
      if (danger > bestDanger) {
        bestDanger = danger;
        target = threats[i];
      }
    }

    let role = shape === 'line' ? 'wall' : shape === 'ring' ? 'net' : shape === 'arrow' ? 'projectile' : 'ribbon';
    if (isRing && target === null && nearBird) role = 'mantle';

    return { shape, role, path, target, nearBird };
  }

  function classifyThreeShapes(p) {
    const a = p[0];
    const b = p[p.length - 1];
    const chord = Math.hypot(b.x - a.x, b.y - a.y);
    const size = extentOf(p);
    const length = arcLength(p);
    if (chord > 0.94 * length) return 'line';

    const corners = simplified(p, Math.max(size.x, size.y) * 0.061);
    const arms = [];
    for (let i = 1; i < corners.length; i++) {
      arms.push({ x: corners[i].x - corners[i - 1].x, y: corners[i].y - corners[i - 1].y });
    }
    let turn = 0;
    for (let i = 1; i < arms.length; i++) {
      turn += angleBetween(arms[i - 1].x, arms[i - 1].y, arms[i].x, arms[i].y);
    }

    if (chord < 0.205 * length && Math.abs(turn) > 0.62 * TAU) return 'ring';

    if (arms.length === 2) {
      const l0 = Math.hypot(arms[0].x, arms[0].y);
      const l1 = Math.hypot(arms[1].x, arms[1].y);
      if (l0 > 1 && l1 > 1) {
        const ang = (Math.abs(angleBetween(-arms[0].x, -arms[0].y, arms[1].x, arms[1].y)) * 360) / TAU;
        const ratio = Math.max(l0, l1) / Math.min(l0, l1);
        if (ratio < 1.78 && ang <= 103) return 'arrow';
      }
    }
    return 'ribbon';
  }

  // --- Formation, Ink & Collision (Formation.swift, Ink.swift, Collision.swift) ---
  class Formation {
    constructor(id, shape, role, path, birds) {
      this.id = id;
      this.shape = shape;
      this.role = role;
      this.path = path;
      this.lifetime = 2.1;
      const ext = extentOf(path);
      this.center = { x: ext.midX, y: ext.midY };
      this.extentY = ext.y;
      this.length = Math.max(1, arcLength(path));
      this.initial = birds.length;
      this.mass = this.initial;
      this.age = 0;
      this.vx = 0;
      this.vy = 0;
      this.spent = false;
      this.combo = false;
      this.contraction = 0;
      this.light = 0;
      this.anchor = role === 'mantle' ? 'fledgling' : role === 'projectile' ? 'moving' : 'world';
      this.slots = Array.from({ length: path.length }, () => []);
      for (let i = 0; i < birds.length; i++) {
        this.slots[Math.floor((i * path.length) / birds.length)].push(birds[i]);
      }
    }

    get broken() {
      return this.spent || this.mass / Math.max(1, this.initial) < 0.38 || this.age >= this.lifetime;
    }

    get ready() {
      return this.age >= 0.34 && !this.broken;
    }

    advance(dt, driftX, driftY, target) {
      this.age += dt;
      this.light = Math.max(0, this.light - dt);
      if (!this.ready) return;
      if (this.anchor === 'fledgling') {
        this.translate(driftX, driftY);
      } else if (this.anchor === 'moving') {
        if (target) {
          const speed = Math.max(Math.hypot(this.vx, this.vy), 520);
          const dx = target.x - this.center.x;
          const dy = target.y - this.center.y;
          const dist = Math.hypot(dx, dy);
          const lead = Math.min(0.8, dist / speed);
          const ax = target.x + target.vx * lead - this.center.x;
          const ay = target.y + target.vy * lead - this.center.y;
          const aLen = Math.hypot(ax, ay) || 1;
          const aimX = ax / aLen;
          const aimY = ay / aLen;
          const vLen = Math.hypot(this.vx, this.vy);
          if (vLen < 1e-4) {
            this.vx = aimX * speed;
            this.vy = aimY * speed;
          } else {
            const nx = this.vx / vLen + aimX * dt * 3;
            const ny = this.vy / vLen + aimY * dt * 3;
            const nLen = Math.hypot(nx, ny) || 1;
            this.vx = (nx / nLen) * speed;
            this.vy = (ny / nLen) * speed;
          }
        }
        this.translate(this.vx * dt, this.vy * dt);
      }
      if (this.contraction > 0) {
        this.contraction -= dt;
        this.length *= 1 - dt * 1.2;
        for (let k = 0; k < this.path.length; k++) {
          this.path[k].x += (this.center.x - this.path[k].x) * dt * 1.2;
          this.path[k].y += (this.center.y - this.path[k].y) * dt * 1.2;
        }
      }
    }

    translate(ox, oy) {
      if (ox === 0 && oy === 0) return;
      this.center.x += ox;
      this.center.y += oy;
      for (let i = 0; i < this.path.length; i++) {
        this.path[i].x += ox;
        this.path[i].y += oy;
      }
    }

    nearest(pt) {
      let best = 0;
      let bestD2 = Infinity;
      for (let i = 0; i < this.path.length; i++) {
        const dx = pt.x - this.path[i].x;
        const dy = pt.y - this.path[i].y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestD2) {
          bestD2 = d2;
          best = i;
        }
      }
      return best;
    }

    tangent(i) {
      const a = this.path[Math.max(0, i - 3)];
      const b = this.path[Math.min(this.path.length - 1, i + 3)];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const l = Math.hypot(dx, dy) || 1;
      return { x: dx / l, y: dy / l };
    }

    density(slot) {
      const lo = Math.max(0, slot - 4);
      const hi = Math.min(this.path.length - 1, slot + 4);
      let cnt = 0;
      for (let i = lo; i <= hi; i++) cnt += this.slots[i].length;
      return (cnt * this.slots.length) / (hi - lo + 1) / this.length;
    }

    remove(count, slot) {
      const birds = [];
      for (let rad = 0; rad < this.slots.length; rad++) {
        const candidates = rad === 0 ? [slot] : [slot - rad, slot + rad];
        for (const i of candidates) {
          if (i < 0 || i >= this.slots.length) continue;
          const arr = this.slots[i];
          const n = Math.min(count - birds.length, arr.length);
          if (n > 0) {
            birds.push(...arr.splice(arr.length - n, n));
            this.mass -= n;
            if (birds.length === count) return birds;
          }
        }
      }
      return birds;
    }
  }

  class Ink {
    constructor(population) {
      this.population = population;
      this.free = Array.from({ length: population }, (_, i) => i);
      this.formations = [];
      this.scattered = [];
      this.lost = new Set();
      this.serial = 0;
      this.time = 0;
    }

    draw(gesture) {
      const arc = arcLength(gesture.path);
      // Scale ink demand proportionally if mobile runs fewer birds than 3000
      const popScale = this.population / 3000;
      const demand = Math.max(12, Math.floor(arc * (gesture.shape === 'ribbon' ? 1.1 : 2.45) * popScale));
      const n = Math.min(this.free.length, demand);
      if (n <= 0) return null;
      const birds = this.free.splice(this.free.length - n, n);
      this.serial += 1;
      const f = new Formation(this.serial, gesture.shape, gesture.role, gesture.path, birds);
      this.formations.push(f);
      return f;
    }

    damage(f, slot, count, killed, flockLost) {
      const hit = f.remove(count, slot);
      const deaths = Math.min(3, killed, hit.length);
      for (let i = 0; i < deaths; i++) {
        this.lost.add(hit[i]);
        flockLost[hit[i]] = 1;
      }
      if (deaths < hit.length) {
        this.scattered.push({ birds: hit.slice(deaths), until: this.time + 2.4 });
      }
    }

    tick(dt) {
      this.time += dt;
      while (this.scattered.length > 0 && this.scattered[0].until <= this.time) {
        this.free.push(...this.scattered.shift().birds);
      }
      for (let i = this.formations.length - 1; i >= 0; i--) {
        const f = this.formations[i];
        if (f.broken) {
          this.free.push(...f.remove(f.mass, 0));
          this.formations.splice(i, 1);
        }
      }
    }
  }

  function resolveCollision(f, slot, body, ink, flockLost, thrown = false) {
    const binding = f.density(slot) * 12 * (3000 / ink.population);
    const dx = body.x - f.center.x;
    const dy = body.y - f.center.y;
    const dLen = Math.hypot(dx, dy) || 1;
    const approach = Math.max(0, (f.vx * dx + f.vy * dy) / dLen) * 0.085;
    const resistance = f.mass * (3000 / ink.population) * (binding + approach);
    const momentum = body.mass * Math.hypot(body.vx, body.vy);
    const load = thrown && f.role === 'net' ? 0 : momentum / Math.max(1, resistance);
    const response = load > 1 ? 'pierce' : f.role === 'net' ? 'cage' : f.role === 'projectile' ? 'launch' : 'deflect';

    const n = Math.min(f.mass, Math.floor(f.mass * Math.min(0.75, 0.065 * load * load)));
    const loss = load > 0.94 ? Math.min(3, Math.floor(load * 2), n) : 0;
    ink.damage(f, slot, n, loss, flockLost);
    if (f.role === 'projectile') f.spent = true;

    const t = f.tangent(slot);
    const bSpd = Math.hypot(body.vx, body.vy);
    const fSpd = Math.hypot(f.vx, f.vy);
    const speed = bSpd * (1.65 - Math.min(1, load)) + fSpd * 0.45;
    let vx = 0, vy = 0;

    if (response === 'pierce') {
      const m = 1 - 1 / load;
      vx = body.vx * m;
      vy = body.vy * m;
    } else if (response === 'launch') {
      const fl = fSpd || 1;
      vx = (f.vx / fl) * speed;
      vy = (f.vy / fl) * speed;
    } else if (response === 'cage') {
      vx = 0;
      vy = 0;
    } else {
      const dot = body.vx * t.x + body.vy * t.y;
      const rx = t.x * 2 * dot - body.vx;
      const ry = t.y * 2 * dot - body.vy;
      const rLen = Math.hypot(rx, ry) || 1;
      vx = (rx / rLen) * speed;
      vy = (ry / rLen) * speed;
    }

    return {
      response,
      vx,
      vy,
      scattered: n - loss,
      lost: loss,
      stopped: response !== 'pierce',
    };
  }

  // --- Peregrine Attack & Escape State Machines (Threat.swift & Collision.swift) ---
  class Attack {
    constructor(spec, span, bird, narrowScale) {
      this.kind = spec.kind;
      this.span = span;
      this.side = spec.side;
      this.speed = spec.speed || (spec.kind === 'pair' ? 228 : 210);
      this.elapsed = -((spec.delay) || 0);
      this.phase = 'arrive';
      this.breached = new Set();
      this.casualties = 0;
      this.flinched = false;
      this.warned = false;
      this.launch = span - 2.12;
      this.narrowScale = narrowScale;
      const pos = this.approach(bird);
      const dx = bird.x - pos.x;
      const dy = bird.y - pos.y;
      const dl = Math.hypot(dx, dy) || 1;
      this.body = {
        kind: this.kind,
        mass: this.kind === 'pair' ? 80 : 90,
        radius: this.kind === 'pair' ? 19 : 20,
        x: pos.x,
        y: pos.y,
        vx: (dx / dl) * this.speed,
        vy: (dy / dl) * this.speed,
      };
    }

    get deadline() { return this.span - this.elapsed; }
    get tuck() { return this.phase === 'dive' ? unit((this.elapsed - this.launch) / 0.32) : 0; }
    get glint() {
      const t = this.elapsed - this.launch;
      return unit(1 - Math.abs(t + 0.43) * 2.2);
    }

    approach(bird) {
      const u = unit(this.elapsed / Math.max(0.1, this.launch));
      const xReach = (565 - 223 * u) * this.narrowScale;
      return {
        x: bird.x + this.side * xReach,
        y: bird.y + 269 - 93 * u + 18 * Math.sin(u * Math.PI),
      };
    }

    advance(dt, target, lead) {
      this.elapsed += dt;
      if (this.elapsed < 0) {
        this.body = { ...this.body, ...this.approach(target) };
        return;
      }
      if (this.elapsed < this.launch) {
        this.phase = this.glint > 0 ? 'glint' : 'arrive';
        const next = this.approach(target);
        this.body.vx = (next.x - this.body.x) / Math.max(dt, 0.001);
        this.body.vy = (next.y - this.body.y) / Math.max(dt, 0.001);
        this.body.x = next.x;
        this.body.y = next.y;
        return;
      }
      const start = this.phase !== 'dive';
      this.phase = 'dive';
      if (start || this.breached.size === 0) {
        if (start) {
          const dx = target.x - this.body.x;
          const dy = target.y - this.body.y;
          const dLen = Math.hypot(dx, dy) || 1;
          const lTime = Math.min(1.5, dLen / this.speed);
          const ax = dx + lead.x * lTime;
          const ay = dy + lead.y * lTime;
          const aLen = Math.hypot(ax, ay) || 1;
          this.body.vx = (ax / aLen) * this.speed;
          this.body.vy = (ay / aLen) * this.speed;
        }
      }
      this.body.x += this.body.vx * dt;
      this.body.y += this.body.vy * dt;
    }
  }

  class Escape {
    constructor(incoming) {
      this.body = { ...incoming };
      this.response = 'deflect';
      this.origin = { x: incoming.x, y: incoming.y };
      this.ivx = incoming.vx;
      this.ivy = incoming.vy;
      this.age = 0;
      this.contacted = new Set();
    }

    get finished() { return this.age > 1.6; }

    redirect(hit, f, bird) {
      this.contacted.add(f.id);
      this.coast(hit.vx, hit.vy);
      if (!hit.stopped) return;
      this.age = 0;
      this.origin = { x: f.center.x, y: f.center.y };
      this.response = hit.response;
      if (this.response === 'cage') f.contraction = 0.42;
      if (this.response === 'cage' || Math.hypot(this.ivx, this.ivy) < 10) {
        const ax = this.origin.x - bird.x;
        const ay = this.origin.y - bird.y;
        const al = Math.hypot(ax, ay);
        if (al > 1e-4) {
          this.ivx = (ax / al) * 260;
          this.ivy = (ay / al) * 260;
        } else {
          this.ivx = 0;
          this.ivy = 260;
        }
      }
    }

    advance(dt) {
      this.age += dt;
      if (this.response === 'cage' && this.age < 0.42) {
        this.body.vx = (this.origin.x - this.body.x) * 5;
        this.body.vy = (this.origin.y - this.body.y) * 5;
      } else {
        this.body.vx = this.ivx;
        this.body.vy = this.ivy;
      }
      this.body.x += this.body.vx * dt;
      this.body.y += this.body.vy * dt;
    }

    knock(other) {
      const dx = other.x - this.body.x;
      const dy = other.y - this.body.y;
      const d = Math.hypot(dx, dy);
      if (d >= this.body.radius + other.radius || d < 1e-5) return false;
      const nx = dx / d, ny = dy / d;
      const closing = (this.body.vx - other.vx) * nx + (this.body.vy - other.vy) * ny;
      if (closing <= 0) return false;
      const k = (2 * closing) / (this.body.mass + other.mass);
      this.body.vx -= nx * k * other.mass;
      this.body.vy -= ny * k * other.mass;
      other.vx += nx * k * this.body.mass;
      other.vy += ny * k * this.body.mass;
      this.coast(this.body.vx, this.body.vy);
      return true;
    }

    coast(vx, vy) {
      this.body.vx = vx;
      this.body.vy = vy;
      this.ivx = vx;
      this.ivy = vy;
      this.response = 'deflect';
    }
  }

  // --- Synthesized Web Audio (Sound.swift, off until first click) ---
  class SynthAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
      this.noiseBuf = null;
      this.pitches = [293.66, 392.0, 440.0, 587.33];
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.7;
      this.master.connect(this.ctx.destination);

      // Soft noise buffer for wind bed & pours
      const lenS = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, lenS, this.ctx.sampleRate);
      const ch = this.noiseBuf.getChannelData(0);
      const rand = makeRng(257);
      let low = 0;
      for (let i = 0; i < lenS; i++) {
        low += (rand() - 0.5 - low) * 0.04;
        ch[i] = low * 2.5;
      }

      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.noiseBuf;
      windSrc.loop = true;
      const windGain = this.ctx.createGain();
      windGain.gain.value = 0.045;
      windSrc.connect(windGain);
      windGain.connect(this.master);
      windSrc.start();
    }

    setMuted(m) {
      this.muted = m;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(m ? 0 : 0.7, this.ctx.currentTime, 0.04);
      }
    }

    playSave() {
      if (!this.ctx || this.muted) return;
      const t0 = this.ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const freq = this.pitches[i] * 2;
        const osc = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc2.type = 'sine';
        osc.frequency.value = freq;
        osc2.frequency.value = freq * 2.003;
        const start = t0 + i * 0.043;
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.055, start + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 1.35);
        osc.connect(g);
        osc2.connect(g);
        g.connect(this.master);
        osc.start(start);
        osc2.start(start);
        osc.stop(start + 1.4);
        osc2.stop(start + 1.4);
      }
    }

    playHawk(side) {
      if (!this.ctx || this.muted) return;
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const pan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1420, t0);
      osc.frequency.linearRampToValueAtTime(919, t0 + 0.62);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.045, t0 + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.63);
      osc.connect(g);
      if (pan) {
        pan.pan.value = clamp(side * 0.55, -1, 1);
        g.connect(pan);
        pan.connect(this.master);
      } else {
        g.connect(this.master);
      }
      osc.start(t0);
      osc.stop(t0 + 0.65);
    }

    playPour(mass) {
      if (!this.ctx || this.muted || !this.noiseBuf) return;
      const t0 = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 520;
      bp.Q.value = 1.4;
      const g = this.ctx.createGain();
      const amp = 0.08 + 0.1 * unit(mass / 1500);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(amp, t0 + 0.09);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.4);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start(t0);
      src.stop(t0 + 0.42);
    }

    playImpact(mass) {
      if (!this.ctx || this.muted) return;
      const t0 = this.ctx.currentTime;
      const weight = Math.sqrt(unit(mass / 600));
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(148 - 77 * weight, t0);
      osc.frequency.exponentialRampToValueAtTime(48, t0 + 0.22);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.09 + 0.1 * weight, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    }
  }

  // --- Ten rising Chapter I ("Late") encounters ---
  const ENCOUNTERS = [
    { hintShape: 'wall', hintText: 'Draw a wall across the dive', specs: [{ kind: 'falcon', side: 1, speed: 202 }] },
    { hintShape: 'arrow', hintText: 'Draw an arrow > toward the hawk', specs: [{ kind: 'falcon', side: -1, speed: 212 }] },
    { hintShape: 'ring', hintText: 'Circle the fledgling for a mantle, or ring a hawk', specs: [{ kind: 'pair', side: 1, speed: 218 }, { kind: 'pair', side: -1, speed: 218, delay: 0.76 }] },
    { specs: [{ kind: 'falcon', side: 1, speed: 224 }] },
    { specs: [{ kind: 'falcon', side: -1, speed: 228 }, { kind: 'falcon', side: 1, speed: 220, delay: 0.92 }] },
    { specs: [{ kind: 'pair', side: -1, speed: 232 }, { kind: 'pair', side: 1, speed: 232, delay: 0.72 }] },
    { specs: [{ kind: 'falcon', side: 1, speed: 242 }, { kind: 'falcon', side: -1, speed: 242, delay: 0.56 }] },
    { specs: [{ kind: 'pair', side: 1, speed: 248 }, { kind: 'pair', side: -1, speed: 248, delay: 0.62 }] },
    { specs: [{ kind: 'falcon', side: -1, speed: 254 }, { kind: 'falcon', side: 1, speed: 250, delay: 0.48 }, { kind: 'falcon', side: 1, speed: 242, delay: 1.12 }] },
    { specs: [{ kind: 'pair', side: 1, speed: 260 }, { kind: 'pair', side: -1, speed: 260, delay: 0.45 }, { kind: 'falcon', side: 1, speed: 264, delay: 1.02 }] },
  ];

  // --- Main Game Controller ---
  class MurmurationDemo {
    constructor() {
      this.canvas = document.getElementById('canvas');
      this.ctx = this.canvas.getContext('2d');
      this.isTouchLike = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
      this.population = this.isTouchLike ? 1500 : 2600;

      // Reduced motion preference
      const rmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion = rmQuery.matches;
      if (rmQuery.addEventListener) {
        rmQuery.addEventListener('change', (e) => { this.reducedMotion = e.matches; });
      }

      // Build procedural assets once
      this.exposures = buildExposures();
      this.cirrus = buildCirrus();
      this.landFar = buildLandscape(false);
      this.landNear = buildLandscape(true);
      this.fledglingSprites = buildFledglingSprites();
      this.birdBatch = new BirdBatch(buildBirdAtlas());
      this.flock = new Flock(this.population);
      this.audio = new SynthAudio();

      // DOM elements
      this.hudEl = document.getElementById('hud');
      this.feathersEl = document.getElementById('feathers');
      this.waveEl = document.getElementById('wave-label');
      this.scoreEl = document.getElementById('score-label');
      this.muteBtn = document.getElementById('mute-btn');
      this.titleEl = document.getElementById('title-overlay');
      this.titlePromptEl = document.getElementById('title-prompt');
      this.chapterEl = document.getElementById('chapter-banner');
      this.adviceEl = document.getElementById('advice');
      this.endCardEl = document.getElementById('end-card');
      this.endStatsEl = document.getElementById('end-stats');
      this.playAgainBtn = document.getElementById('play-again');

      if (this.isTouchLike) this.titlePromptEl.textContent = 'Tap to begin';

      this.resetState('title');
      this.updateViewport();
      this.bindEvents();
      this.frameTimes = [];
      this.lastTs = 0;

      // Expose lightweight diagnostics for headless verification
      window.__MURMURATION = {
        get state() {
          return {
            mode: demo.mode,
            wave: demo.index + 1,
            feathers: demo.feathers,
            saves: demo.saves,
            score: demo.score,
            birdCount: demo.flock.count - demo.ink.lost.size,
            freeBirds: demo.ink.free.length,
            formations: demo.ink.formations.map((f) => ({ shape: f.shape, role: f.role, mass: f.mass })),
            attacks: demo.attacks.map((a) => ({ kind: a.kind, phase: a.phase, x: a.body.x, y: a.body.y })),
            fledgling: { x: demo.bird.x, y: demo.bird.y },
            avgFrameMs: demo.avgFrameMs,
          };
        },
        screenToWorld: (cx, cy) => demo.screenToWorld(cx, cy),
        worldToScreen: (wx, wy) => ({
          x: demo.offsetX + wx * demo.scale,
          y: demo.offsetY + (H - wy) * demo.scale,
        }),
        skipToEnd: () => {
          demo.index = ENCOUNTERS.length - 1;
          demo.attacks = [];
          demo.escapes = [];
          demo.mode = 'home';
          demo.showEndCard();
        },
      };
      const demo = this;
    }

    resetState(mode) {
      this.mode = mode; // 'title' | 'playing' | 'lost' | 'home'
      this.time = 0;
      this.pan = 0;
      this.age = 0;
      this.rest = 0;
      this.recovery = 0;
      this.hitstop = 0;
      this.pulse = 0;
      this.hurt = 0;
      this.feedback = 0;
      this.message = '';
      this.index = 0;
      this.feathers = 5;
      this.streak = 0;
      this.saves = 0;
      this.style = 0;
      this.score = 0;
      this.drawnCounts = {};
      this.seenHints = new Set();
      this.activeHint = null;
      this.flashX = 640;
      this.flashY = 410;
      this.history = [];
      this.drawing = [];
      this.isPointerDown = false;
      this.attacks = [];
      this.escapes = [];
      this.impacts = [];
      this.labels = [];

      // Fledgling flight model (FlightModel.swift)
      this.pilot = { x: 640, y: 410, vx: 0, vy: 0, stamina: 0.72, beat: 0, hidden: false };
      this.ink = new Ink(this.population);
      this.flock.initBirds();

      this.chapterBannerTimer = mode === 'playing' ? 4.2 : 0;
      this.syncUI();
    }

    get bird() {
      return { x: this.pilot.x, y: this.pilot.y };
    }

    get perching() {
      if (this.mode !== 'playing' || this.attacks.length > 0 || this.index + 1 >= ENCOUNTERS.length) return 0;
      const interval = 5.4;
      return ease((this.age - interval + 1.7) / 0.55) * ease((interval - this.age) / 0.58);
    }

    get fledglingPos() {
      const p = this.perching;
      if (p <= 0) return this.bird;
      return {
        x: this.pilot.x + (612 - this.pilot.x) * p,
        y: this.pilot.y + (193 - this.pilot.y) * p,
      };
    }

    get flockCenterX() {
      const p = this.perching;
      if (p <= 0) return this.pilot.x;
      return this.pilot.x + (612 - this.pilot.x) * p;
    }

    get flockCenterY() {
      const p = this.perching;
      if (p <= 0) return this.pilot.y;
      return this.pilot.y + (275 - this.pilot.y) * p;
    }

    get fraction() {
      return (this.index + unit(this.age / 5.4)) / ENCOUNTERS.length;
    }

    updateViewport() {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.vw = vw;
      this.vh = vh;
      this.dpr = dpr;
      this.canvas.width = Math.round(vw * dpr);
      this.canvas.height = Math.round(vh * dpr);

      if (vw >= vh) {
        // Landscape desktop/tablet: fit height or width seamlessly
        this.scale = Math.max(vw / W, vh / H);
        if (vw / vh < 1.35) this.scale = vw / W;
      } else {
        // Portrait phone: zoom cleanly on central 820 sky units so birds & drawing feel generous
        this.scale = vw / 820;
      }
      this.offsetX = (vw - W * this.scale) * 0.5;
      this.offsetY = (vh - H * this.scale) * 0.5;
    }

    screenToWorld(cx, cy) {
      return {
        x: (cx - this.offsetX) / this.scale,
        y: H - (cy - this.offsetY) / this.scale,
      };
    }

    startPlay() {
      this.audio.unlock();
      this.endCardEl.classList.remove('visible');
      this.titleEl.classList.add('hidden');
      this.resetState('playing');
      this.spawnEncounter();
    }

    spawnEncounter() {
      this.age = 0;
      const enc = ENCOUNTERS[this.index];
      const narrowScale = this.vw < this.vh ? 0.72 : 1.0;
      const span = 4.9 - Math.min(1.1, this.index * 0.11);
      this.attacks = enc.specs.map((spec) => new Attack(spec, span, this.bird, narrowScale));

      if (enc.hintShape && !this.seenHints.has(enc.hintShape)) {
        this.seenHints.add(enc.hintShape);
        this.activeHint = { shape: enc.hintShape, text: enc.hintText, span };
      } else {
        this.activeHint = null;
      }
      this.syncUI();
    }

    bindEvents() {
      window.addEventListener('resize', () => this.updateViewport());

      this.titleEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (this.mode === 'title') this.startPlay();
      });

      this.playAgainBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.startPlay();
      });

      this.muteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.unlock();
        this.audio.setMuted(!this.audio.muted);
        this.muteBtn.textContent = this.audio.muted ? 'Sound off' : 'Sound on';
      });

      window.addEventListener('keydown', (e) => {
        if (e.key === 'm' || e.key === 'M') {
          this.audio.unlock();
          this.audio.setMuted(!this.audio.muted);
          this.muteBtn.textContent = this.audio.muted ? 'Sound off' : 'Sound on';
        } else if ((e.key === 'Enter' || e.key === ' ') && this.mode === 'title') {
          this.startPlay();
        }
      });

      const onDown = (e) => {
        if (e.target === this.muteBtn || e.target === this.playAgainBtn) return;
        this.audio.unlock();
        if (this.mode === 'title') {
          this.startPlay();
          return;
        }
        if (this.mode !== 'playing') return;
        this.isPointerDown = true;
        const pt = this.screenToWorld(e.clientX, e.clientY);
        this.drawing = [pt];
      };

      const onMove = (e) => {
        if (!this.isPointerDown || this.mode !== 'playing' || this.drawing.length === 0) return;
        const pt = this.screenToWorld(e.clientX, e.clientY);
        const last = this.drawing[this.drawing.length - 1];
        if (Math.hypot(pt.x - last.x, pt.y - last.y) > 3 && this.drawing.length < 2048) {
          this.drawing.push(pt);
        }
      };

      const onUp = () => {
        if (!this.isPointerDown) return;
        this.isPointerDown = false;
        if (this.mode !== 'playing' || this.drawing.length < 2) {
          this.drawing = [];
          return;
        }
        const gesture = readGesture(this.drawing, this.bird, this.attacks);
        this.drawing = [];
        if (!gesture) return;
        const formation = this.ink.draw(gesture);
        if (!formation) return;
        this.audio.playPour(formation.mass);
        this.drawnCounts[formation.shape] = (this.drawnCounts[formation.shape] || 0) + 1;

        const name = formation.shape === 'ring' || formation.shape === 'line'
          ? formation.role
          : formation.shape;
        this.labels.push({
          text: name.charAt(0).toUpperCase() + name.slice(1),
          x: clamp(formation.center.x, 86, 1194),
          y: Math.min(708, formation.center.y + formation.extentY * 0.5 + 14),
          age: 0,
        });

        // Clear first-time hint once player draws a matching shape
        if (this.activeHint && (
          (this.activeHint.shape === 'wall' && formation.shape === 'line') ||
          (this.activeHint.shape === 'arrow' && formation.shape === 'arrow') ||
          (this.activeHint.shape === 'ring' && formation.shape === 'ring')
        )) {
          this.activeHint = null;
        }
      };

      this.canvas.addEventListener('pointerdown', onDown);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    }

    syncUI() {
      const playing = this.mode === 'playing';
      this.hudEl.classList.toggle('visible', playing);
      this.muteBtn.textContent = this.audio.muted ? 'Sound off' : 'Sound on';

      let pips = '';
      for (let i = 0; i < 5; i++) {
        pips += `<span class="feather-pip ${i < this.feathers ? '' : 'lost'}">${i < this.feathers ? '◆' : '◇'}</span>`;
      }
      this.feathersEl.innerHTML = pips;
      this.waveEl.textContent = `${Math.min(this.index + 1, ENCOUNTERS.length)} / ${ENCOUNTERS.length}`;
      this.scoreEl.textContent = `${this.score}`;
    }

    showEndCard() {
      const favKey = Object.keys(this.drawnCounts).sort(
        (a, b) => (this.drawnCounts[b] || 0) - (this.drawnCounts[a] || 0)
      )[0];
      const favName = !favKey ? 'None' : favKey === 'line' ? 'Wall' : favKey.charAt(0).toUpperCase() + favKey.slice(1);
      this.endStatsEl.textContent =
        `${this.saves} saves  ·  ${this.style} stylish  ·  ${this.ink.lost.size} birds lost  ·  Favourite shape: ${favName}`;
      this.hudEl.classList.remove('visible');
      this.adviceEl.classList.remove('visible');
      this.endCardEl.classList.add('visible');
    }

    step(dt) {
      if (this.hitstop > 1e-6) {
        this.hitstop -= dt;
        return;
      }

      for (let i = this.impacts.length - 1; i >= 0; i--) {
        this.impacts[i].age += dt;
        if (this.impacts[i].age >= 0.75) this.impacts.splice(i, 1);
      }

      for (let i = this.labels.length - 1; i >= 0; i--) {
        this.labels[i].age += dt;
        if (this.labels[i].age >= 1.15) this.labels.splice(i, 1);
      }

      // 25% slow motion while drawing!
      const slowFactor = this.drawing.length > 0 ? 0.25 : this.pulse > 0.78 ? 0.32 : 1.0;
      const delta = dt * slowFactor;
      this.time += delta;
      this.pulse = Math.max(0, this.pulse - dt * 1.55);
      this.hurt = Math.max(0, this.hurt - dt * 1.65);
      this.feedback = Math.max(0, this.feedback - dt);
      if (this.chapterBannerTimer > 0) this.chapterBannerTimer = Math.max(0, this.chapterBannerTimer - dt);

      const prevX = this.pilot.x;
      const prevY = this.pilot.y;
      this.stepPilot(delta);
      this.stepBodies(delta, this.pilot.x - prevX, this.pilot.y - prevY);

      if (this.mode === 'lost' && this.hurt === 0) {
        this.resetState('playing');
        this.spawnEncounter();
        return;
      }

      if (this.mode === 'playing') {
        this.recovery -= delta;
        this.age += delta;

        for (let i = 0; i < this.attacks.length; i++) {
          const a = this.attacks[i];
          a.advance(delta, this.bird, { x: this.pilot.vx, y: this.pilot.vy });
          if (!a.warned && a.glint > 0) {
            this.audio.playHawk(a.side);
            a.warned = true;
          }
        }

        // Ring + arrow boost combo (Contact.swift)
        for (let i = 0; i < this.ink.formations.length; i++) {
          const f = this.ink.formations[i];
          if (!f.ready || f.role !== 'projectile' || f.light > 0) continue;
          for (let j = 0; j < this.ink.formations.length; j++) {
            const g = this.ink.formations[j];
            if (!g.ready || g.shape !== 'ring') continue;
            if (encloses(g.path, f.center)) {
              f.vx *= 1.35;
              f.vy *= 1.35;
              f.light = 0.8;
              f.combo = true;
              g.combo = true;
            }
          }
        }

        this.followThrows();

        for (let i = this.attacks.length - 1; i >= 0; i--) {
          const a = this.attacks[i];
          if (!this.collide(a)) {
            this.checkArrival(a);
          }
          if (this.mode === 'lost') break;
        }

        if (this.mode === 'playing' && this.attacks.length === 0 && this.recovery <= 0 && this.hurt < 0.55 && this.age >= 5.2) {
          if (this.index + 1 < ENCOUNTERS.length) {
            this.index += 1;
            this.spawnEncounter();
          } else {
            this.rest += delta;
            if (this.rest >= 1.8) {
              this.mode = 'home';
              this.showEndCard();
            }
          }
        }
      }

      this.pan += delta * (this.reducedMotion ? 7 : 26);
      this.flock.step(delta * (this.reducedMotion ? 0.65 : 1.0), this);

      // Update fledgling trail
      if (this.mode !== 'title') {
        const fp = this.fledglingPos;
        this.history.push(fp);
        if (this.history.length > 15) this.history.shift();
      }
    }

    stepPilot(dt) {
      const p = this.pilot;
      let aimX = 640 + 63 * Math.sin(this.time * 0.51);
      let aimY = 410 + 38 * Math.sin(this.time * 0.93) + 12 * Math.sin(this.time * 2.1);
      if (this.mode === 'home') {
        aimX = 640 + 45 * Math.sin(this.time * 0.4);
        aimY = 420 + 25 * Math.sin(this.time * 0.7);
      }

      p.hidden = false;
      for (let i = 0; i < this.ink.formations.length; i++) {
        const f = this.ink.formations[i];
        if (f.ready && f.role === 'mantle' && encloses(f.path, p)) {
          p.hidden = true;
          break;
        }
      }

      for (let i = 0; i < this.attacks.length; i++) {
        const a = this.attacks[i];
        if (a.flinched || a.phase !== 'dive') continue;
        const dx = p.x - a.body.x;
        const dy = p.y - a.body.y;
        const d = Math.hypot(dx, dy);
        if (d < 195 && d > 1) {
          p.vx += (dx / d) * 89;
          p.vy += (dy / d) * 89;
          a.flinched = true;
        }
      }

      const drain = p.hidden ? 0.32 : 0;
      p.stamina = Math.min(0.76, unit(p.stamina + dt * (drain > 0 ? -drain : 0.18)));
      if (!p.hidden) p.beat += dt * (2.4 + 1.55 * p.stamina) * TAU;
      const flap = p.hidden ? -185 : -86 * Math.sin(p.beat);
      const fatigue = (1 - p.stamina) * 128;
      const effX = (aimX - p.x) * 17 - p.vx * 6.2;
      const effY = (aimY - p.y) * 17 - p.vy * 6.2;
      p.vx += effX * dt;
      p.vy += (effY + flap - fatigue) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    stepBodies(dt, driftX, driftY) {
      for (let i = this.escapes.length - 1; i >= 0; i--) {
        this.escapes[i].advance(dt);
        if (this.escapes[i].finished) this.escapes.splice(i, 1);
      }
      for (let i = 0; i < this.ink.formations.length; i++) {
        const f = this.ink.formations[i];
        let bestTarget = null;
        let bestDanger = -Infinity;
        for (let j = 0; j < this.attacks.length; j++) {
          const b = this.attacks[j].body;
          const dx = this.bird.x - b.x;
          const dy = this.bird.y - b.y;
          const d = Math.hypot(dx, dy) || 1;
          const dot = (dx * b.vx + dy * b.vy) / d;
          const danger = (b.mass * (1 + Math.max(0, dot))) / d;
          if (danger > bestDanger) {
            bestDanger = danger;
            bestTarget = b;
          }
        }
        f.advance(dt, driftX, driftY, bestTarget);
      }
      this.ink.tick(dt);
    }

    contact(f, b) {
      const slot = f.nearest(b);
      const pt = f.path[slot];
      const d = Math.hypot(pt.x - b.x, pt.y - b.y);
      if (d < b.radius + 14) return slot;
      if (f.role === 'net' && encloses(f.path, b)) return slot;
      if (f.role === 'mantle' && this.pilot.hidden && (d < 65 || encloses(f.path, b))) return slot;
      return -1;
    }

    followThrows() {
      for (let i = 0; i < this.escapes.length; i++) {
        const esc = this.escapes[i];
        for (let fi = 0; fi < this.ink.formations.length; fi++) {
          const f = this.ink.formations[fi];
          if (!f.ready || esc.contacted.has(f.id)) continue;
          const slot = this.contact(f, esc.body);
          if (slot < 0) continue;
          const hit = resolveCollision(f, slot, esc.body, this.ink, this.flock.lost, true);
          this.addImpact(f.path[slot], esc.body.vx, esc.body.vy, 0.65, esc.body.mass);
          esc.redirect(hit, f, this.bird);
          if (hit.stopped) break;
        }
        for (let j = 0; j < i; j++) {
          if (esc.knock(this.escapes[j].body)) {
            this.addImpact(this.escapes[j].body, this.escapes[j].body.vx, this.escapes[j].body.vy, 0.65, this.escapes[j].body.mass);
            this.escapes[j].coast(this.escapes[j].body.vx, this.escapes[j].body.vy);
          }
        }
        for (let ai = this.attacks.length - 1; ai >= 0; ai--) {
          const a = this.attacks[ai];
          if (esc.knock(a.body)) {
            this.addImpact(a.body, a.body.vx, a.body.vy, 0.65, a.body.mass);
            this.escapes.push(new Escape(a.body));
            this.flashX = a.body.x;
            this.flashY = a.body.y;
            this.reward(a, { points: 180, clean: a.casualties === 0, stylish: true }, 'Chain throw');
          }
        }
      }
    }

    collide(a) {
      const b = a.body;
      for (let i = 0; i < this.ink.formations.length; i++) {
        const f = this.ink.formations[i];
        if (!f.ready || a.breached.has(f.id)) continue;
        const slot = this.contact(f, b);
        if (slot < 0) continue;
        const hit = resolveCollision(f, slot, b, this.ink, this.flock.lost, false);
        this.addImpact(f.path[slot], b.vx - f.vx, b.vy - f.vy, 0.62, b.mass);
        a.breached.add(f.id);
        a.casualties += hit.lost;

        if (!hit.stopped) {
          b.vx = hit.vx;
          b.vy = hit.vy;
          continue;
        }

        const esc = new Escape(b);
        esc.contacted = new Set(a.breached);
        esc.redirect(hit, f, this.bird);
        this.escapes.push(esc);

        this.flashX = f.path[slot].x;
        this.flashY = f.path[slot].y;
        const clearance = Math.hypot(b.x - this.bird.x, b.y - this.bird.y);
        const losses = hit.lost + (a.casualties - hit.lost);
        const thrown = Math.hypot(hit.vx, hit.vy) > 155;
        const close = clearance < 70;
        const points = Math.max(0, (thrown ? 180 : 100) + (close ? 80 : 0) - losses * 22 - Math.min(40, Math.floor(hit.scattered / 4)));
        const rating = { points, clean: losses === 0 && !close, stylish: thrown || close || f.combo };
        const label = f.role === 'projectile' ? 'Arrow' : f.role.charAt(0).toUpperCase() + f.role.slice(1);
        this.reward(a, rating, label);
        return true;
      }
      return false;
    }

    checkArrival(a) {
      const b = a.body;
      const dist = Math.hypot(b.x - this.bird.x, b.y - this.bird.y);
      if (dist < b.radius + 15) {
        this.miss(a);
      } else if (a.deadline < -1.6) {
        const idx = this.attacks.indexOf(a);
        if (idx >= 0) this.attacks.splice(idx, 1);
      }
    }

    miss(a) {
      this.addImpact(this.bird, a.body.vx, a.body.vy, 1.0, a.body.mass);
      const idx = this.attacks.indexOf(a);
      if (idx >= 0) this.attacks.splice(idx, 1);
      this.feathers -= 1;
      this.streak = 0;
      this.hurt = 1.0;
      this.pilot.stamina = Math.max(this.pilot.stamina, 0.48);
      this.message = 'Feather lost';
      this.feedback = 1.1;
      this.syncUI();
      if (this.feathers <= 0) {
        this.mode = 'lost';
        this.attacks = [];
        this.drawing = [];
        this.message = 'Returning to I. Late';
        this.feedback = 1.5;
      }
    }

    reward(a, rating, label) {
      const idx = this.attacks.indexOf(a);
      if (idx >= 0) this.attacks.splice(idx, 1);
      this.saves += 1;
      this.streak = rating.clean ? this.streak + 1 : 0;
      if (rating.stylish) this.style += 1;
      const heal = this.feathers < 5 && (rating.stylish || (this.streak > 0 && this.streak % 3 === 0));
      if (heal) this.feathers += 1;
      const gain = rating.points + Math.min(10, this.streak) * 10;
      this.score += gain;
      this.message = `${heal ? 'Feather restored' : label}   +${gain}`;
      this.pulse = 1;
      this.feedback = 0.92;
      this.recovery = 0.30;
      this.audio.playSave();
      this.syncUI();
    }

    addImpact(pt, vx, vy, force, mass) {
      this.audio.playImpact(mass);
      const l = Math.hypot(vx, vy) || 1;
      this.impacts.push({ x: pt.x, y: pt.y, dx: vx / l, dy: vy / l, force, age: 0 });
      this.hitstop = 0.05;
    }

    // --- Rendering ---
    render() {
      const ctx = this.ctx;
      const dpr = this.dpr;
      const vw = this.vw;
      const vh = this.vh;
      const scale = this.scale;
      const ox = this.offsetX;
      const oy = this.offsetY;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Screen shake (disabled under prefers-reduced-motion)
      let shakeX = 0, shakeY = 0;
      if (!this.reducedMotion && this.impacts.length > 0) {
        const hit = this.impacts[this.impacts.length - 1];
        const mag = hit.force * 4 * Math.exp(-hit.age * 12) * scale;
        shakeX = Math.sin(hit.age * 97) * mag;
        shakeY = Math.sin(hit.age * 121) * mag;
      }

      // Sky lighting interpolation: Dawn -> Morning near end of chapter I
      const passage = this.mode === 'playing' || this.mode === 'home' ? unit((this.fraction - 0.84) / 0.16) : 0;
      const dawn = this.exposures[0];
      const morn = this.exposures[1];

      const skyW = W * scale;
      const skyH = H * scale;
      const sx0 = ox - shakeX;
      const sy0 = oy - shakeY;

      // Exact top-edge color of Sky.swift (mix(top + fire*glow, dark, 0.72)) for seamless portrait fill
      const edgeR = Math.round(27 + (16 - 27) * passage);
      const edgeG = Math.round(31 + (49 - 31) * passage);
      const edgeB = Math.round(53 + (65 - 53) * passage);
      if (sy0 > 0) {
        const sg = ctx.createLinearGradient(0, 0, 0, sy0 + 2);
        sg.addColorStop(0, `rgb(${Math.max(10, edgeR - 8)},${Math.max(12, edgeG - 9)},${Math.max(22, edgeB - 14)})`);
        sg.addColorStop(1, `rgb(${edgeR},${edgeG},${edgeB})`);
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, vw, sy0 + 2);
      } else {
        ctx.fillStyle = `rgb(${edgeR},${edgeG},${edgeB})`;
        ctx.fillRect(0, 0, vw, vh);
      }

      // Sky layer
      ctx.drawImage(dawn.skyC, sx0, sy0, skyW, skyH);
      if (passage > 0.002) {
        ctx.save();
        ctx.globalAlpha = passage;
        ctx.drawImage(morn.skyC, sx0, sy0, skyW, skyH);
        ctx.restore();
      }
      if (sy0 > 0) {
        const tg = ctx.createLinearGradient(0, sy0 - 4, 0, sy0 + 44);
        tg.addColorStop(0, `rgba(${edgeR},${edgeG},${edgeB},1)`);
        tg.addColorStop(1, `rgba(${edgeR},${edgeG},${edgeB},0)`);
        ctx.fillStyle = tg;
        ctx.fillRect(0, sy0 - 4, vw, 48);
      }

      // Interpolated Sun Disc (occluded by ridges in Sky.swift)
      const sunX = dawn.worldCenter[0] + (morn.worldCenter[0] - dawn.worldCenter[0]) * passage;
      const sunY = dawn.worldCenter[1] + (morn.worldCenter[1] - dawn.worldCenter[1]) * passage;
      const drawDisc = (ex, alpha) => {
        if (alpha <= 0.01) return;
        const dw = (ex.discC.width / SKY_W) * W * scale;
        const dh = (ex.discC.height / SKY_H) * H * scale;
        const dx = ox + sunX * scale - dw * 0.5 - shakeX;
        const dy = oy + (H - sunY) * scale - dh * 0.5 - shakeY;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(ex.discC, dx, dy, dw, dh);
        ctx.restore();
      };
      drawDisc(dawn, 1 - passage);
      drawDisc(morn, passage);

      // Drifting cirrus cloud veil
      const drift = (this.flock.time * 4 + this.pan * 0.09) % 1280;
      ctx.save();
      ctx.globalAlpha = 0.32;
      const cw = W * scale;
      const ch = 462 * scale;
      const cy = oy + (H - 569 - 231) * scale - shakeY;
      for (let tile = 0; tile < 2; tile++) {
        ctx.drawImage(this.cirrus, ox + (tile * 1280 - drift) * scale - shakeX, cy, cw, ch);
      }
      ctx.restore();

      // Parallax meadow hills (far 0.42x, near 1.0x)
      const drawPlane = (img, speed) => {
        const px = this.pan * speed;
        const mod = px - Math.floor(px / 2048) * 2048;
        const pw = 2048 * scale;
        const ph = 384 * scale;
        const py = oy + (H - 384) * scale + shakeY;
        for (let i = -1; i <= 1; i++) {
          const x = ox + (i * 2048 - mod) * scale + shakeX;
          if (x + pw >= -10 && x <= vw + 10) {
            ctx.drawImage(img, x, py, pw, ph);
          }
        }
      };
      drawPlane(this.landFar, 0.42);
      drawPlane(this.landNear, 1.0);

      // Dawn meadow foreground fill below y=0 (for portrait viewports, feathered over bottom seam)
      if (oy + skyH < vh) {
        const botY = oy + skyH;
        const bg = ctx.createLinearGradient(0, botY - 28, 0, vh);
        bg.addColorStop(0, 'rgba(28, 27, 45, 0)');
        bg.addColorStop(Math.min(0.25, 32 / Math.max(40, vh - botY + 28)), 'rgba(28, 27, 45, 1)');
        bg.addColorStop(1, 'rgb(18, 17, 29)');
        ctx.fillStyle = bg;
        ctx.fillRect(0, botY - 28, vw, vh - botY + 32);
      }

      // Murmuration flock batch
      const birdCanvas = this.birdBatch.render(this.flock);
      ctx.drawImage(birdCanvas, ox + shakeX, oy + shakeY, skyW, skyH);

      // Switch to world transform for vectors/predators/fledgling/hints
      ctx.save();
      ctx.translate(ox + shakeX, oy + shakeY);
      ctx.scale(scale, scale);

      // Helper to convert bottom-up world (wx, wy) to top-down 1280x800 coordinates
      const wy = (y) => H - y;

      // Impact feather bursts & shockwaves
      for (let i = 0; i < this.impacts.length; i++) {
        this.drawBurst(ctx, this.impacts[i]);
      }

      // Peregrine attacks & deflected escapes
      for (let i = 0; i < this.attacks.length; i++) {
        const a = this.attacks[i];
        if (a.elapsed >= 0) this.drawPeregrine(ctx, a.body, a.elapsed, a.glint, a.tuck);
      }
      for (let i = 0; i < this.escapes.length; i++) {
        const e = this.escapes[i];
        ctx.save();
        ctx.globalAlpha = unit((1.6 - e.age) * 3);
        this.drawPeregrine(ctx, e.body, this.time, 0, 0);
        ctx.restore();
      }

      // Fledgling trail & sprite (hidden on title screen like FlockScene.swift)
      if (this.mode !== 'title') {
        if (this.history.length > 1) {
          const d = Math.hypot(
            this.history[this.history.length - 1].x - this.history[0].x,
            this.history[this.history.length - 1].y - this.history[0].y
          );
          const alpha = unit((d - 8) / 10) * 0.6;
          if (alpha > 0.02) {
            ctx.save();
            ctx.strokeStyle = `rgba(255,240,194,${alpha})`;
            ctx.lineWidth = 1.5;
            ctx.shadowColor = 'rgba(255,240,194,0.8)';
            ctx.shadowBlur = 4;
            ctx.beginPath();
            ctx.moveTo(this.history[0].x, wy(this.history[0].y));
            for (let i = 1; i < this.history.length; i++) {
              ctx.lineTo(this.history[i].x, wy(this.history[i].y));
            }
            ctx.stroke();
            ctx.restore();
          }
        }

        const fp = this.fledglingPos;
        const frameIdx = ((Math.floor((this.pilot.beat / TAU) * 12) % 12) + 12) % 12;
        const sprite = this.perching > 0.96 ? this.fledglingSprites.perched : this.fledglingSprites.flightFrames[frameIdx];
        const driftX = this.history.length > 1 ? fp.x - this.history[0].x : 0;
        const rot = this.perching > 0.96 ? 0 : clamp(-driftX * 0.026, -0.55, 0.55);

        ctx.save();
        ctx.translate(fp.x, wy(fp.y));
        ctx.rotate(-rot);
        ctx.drawImage(sprite, -36, -36, 72, 72);
        ctx.restore();

        // Subtle stamina bar when inside mantle or recovering
        if (this.mode === 'playing' && this.pilot.stamina < 0.715) {
          ctx.fillStyle = 'rgba(255, 232, 168, 0.84)';
          ctx.fillRect(this.bird.x - 23, wy(this.bird.y - 26), 46 * (this.pilot.stamina / 0.72), 2);
        }
      }

      // Faint first-time trace hint
      if (this.mode === 'playing' && this.activeHint && this.attacks.length > 0) {
        this.drawHintTrace(ctx, this.activeHint, this.attacks[0]);
      }

      // Live drawing ink trace
      if (this.drawing.length > 1) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 252, 240, 0.85)';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = 'rgba(255, 224, 158, 0.9)';
        ctx.shadowBlur = 7;
        ctx.beginPath();
        ctx.moveTo(this.drawing[0].x, wy(this.drawing[0].y));
        for (let i = 1; i < this.drawing.length; i++) {
          ctx.lineTo(this.drawing[i].x, wy(this.drawing[i].y));
        }
        ctx.stroke();
        ctx.restore();
      }

      // Soft floating formation labels
      for (let i = 0; i < this.labels.length; i++) {
        const lbl = this.labels[i];
        const alpha = ease(lbl.age / 0.28) * ease((1.15 - lbl.age) / 0.53);
        if (alpha <= 0.01) continue;
        ctx.save();
        ctx.font = '24px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(255, 245, 212, ${alpha})`;
        ctx.fillText(lbl.text, lbl.x, wy(lbl.y + 9 * lbl.age));
        ctx.restore();
      }

      // Subtle hurt vignette
      if (this.hurt > 0.01) {
        ctx.fillStyle = `rgba(120, 26, 30, ${this.hurt * 0.22})`;
        ctx.fillRect(0, 0, W, H);
      }

      ctx.restore();

      // Update HTML HUD overlays
      if (this.mode === 'playing') {
        if (this.chapterBannerTimer > 0) {
          const ba = ease((4.2 - this.chapterBannerTimer) / 1.1) * ease(this.chapterBannerTimer / 1.4);
          this.chapterEl.style.opacity = `${ba}`;
        } else {
          this.chapterEl.style.opacity = '0';
        }

        const msg = this.feedback > 0
          ? this.message
          : this.activeHint
          ? this.activeHint.text
          : '';
        if (msg) {
          this.adviceEl.textContent = msg;
          this.adviceEl.classList.add('visible');
        } else {
          this.adviceEl.classList.remove('visible');
        }
      } else {
        this.chapterEl.style.opacity = '0';
        this.adviceEl.classList.remove('visible');
      }
    }

    drawHintTrace(ctx, hint, attack) {
      const a = unit(this.age * 1.4) * unit((hint.span - this.age + 0.6) * 2) * 0.45;
      if (a <= 0.02) return;
      const b = this.bird;
      const pts = [];
      if (hint.shape === 'wall') {
        const sx = attack.side;
        pts.push({ x: b.x + sx * 135, y: b.y - 75 }, { x: b.x + sx * 135, y: b.y + 195 });
      } else if (hint.shape === 'arrow') {
        const sx = attack.side;
        pts.push(
          { x: b.x + sx * 40, y: b.y + 150 },
          { x: b.x + sx * 175, y: b.y + 85 },
          { x: b.x + sx * 40, y: b.y + 20 }
        );
      } else if (hint.shape === 'ring') {
        for (let i = 0; i <= 48; i++) {
          const t = (i / 48) * TAU;
          pts.push({ x: b.x + Math.cos(t) * 105, y: b.y + Math.sin(t) * 105 });
        }
      }
      if (pts.length < 2) return;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 250, 232, ${a})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      ctx.lineDashOffset = -this.time * 24;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, H - pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, H - pts[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    drawBurst(ctx, burst) {
      const t = burst.age;
      const power = burst.force;
      const bx = burst.x;
      const by = H - burst.y;
      const r = 9 + power * 166 * (1 - Math.exp(-t * 5));
      ctx.save();
      ctx.lineWidth = 0.72 + 1.6 * power;
      ctx.strokeStyle = `rgba(255,201,112,${0.54 * ease(1 - t / 0.43)})`;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, TAU);
      ctx.stroke();

      const rand = makeRng(813);
      for (let j = 0; j < 18; j++) {
        const ang = rand() * TAU;
        const s1 = 42 + 112 * rand();
        const s2 = 28 + 156 * rand();
        const vx = burst.dx * s1 + Math.cos(ang) * s2;
        const vy = burst.dy * s1 + Math.sin(ang) * s2;
        const mul = power * (1 - Math.exp(-t * 4));
        const qx = burst.x + vx * mul;
        const qy = burst.y + vy * mul - 147 * t * t;
        const dAng = t * 8 + j * 4.3;
        const dLen = 2 + 6 * rand();
        const dx = Math.cos(dAng) * dLen;
        const dy = Math.sin(dAng) * dLen;
        const nx = dy, ny = -dx;
        const alpha = ease((0.75 - t) / 0.5);
        ctx.fillStyle = j % 3 === 1 ? `rgba(255,201,112,${alpha})` : `rgba(14,16,31,${alpha})`;
        ctx.beginPath();
        ctx.moveTo(qx - dx, H - (qy - dy));
        ctx.quadraticCurveTo(qx + nx * 0.63, H - (qy + ny * 0.63), qx + dx, H - (qy + dy));
        ctx.quadraticCurveTo(qx - nx * 0.18, H - (qy - ny * 0.18), qx - dx, H - (qy - dy));
        ctx.fill();
      }
      ctx.restore();
    }

    // Peregrine silhouette, slate wash, golden rim, stoop streaks, and eye glint (ThreatArt.swift)
    drawPeregrine(ctx, b, t, glint, tuck) {
      const size = b.kind === 'pair' ? 0.92 : 1.1;
      const beat = t * 9.4 + b.x * 0.002;
      const fold = tuck * 0.84;
      const roll = 0.07 * Math.sin(t * 3);
      const diveRot = tuck * Math.atan2(-b.vx, b.vy);
      const totalRot = roll + diveRot;

      ctx.save();
      ctx.translate(b.x, H - b.y);
      ctx.scale(size, -size); // Bottom-up local space matching ThreatArt.swift

      if (tuck > 0) {
        const vl = Math.hypot(b.vx, b.vy) || 1;
        const backX = b.vx / vl;
        const backY = b.vy / vl;
        const px = -backY, py = backX;
        ctx.lineCap = 'round';
        ctx.lineWidth = 4;
        ctx.strokeStyle = `rgba(14,16,31,${0.085 * tuck})`;
        for (let j = -4; j <= 4; j++) {
          const sx = px * j * 2;
          const sy = py * j * 2;
          const tailLen = (72 - Math.abs(j) * 9) * tuck;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - backX * tailLen, sy - backY * tailLen);
          ctx.stroke();
        }
      }

      ctx.rotate(totalRot);
      const ink = '#0e101f';
      const slate = '#3b4a5f';
      const gold = 'rgb(255,201,112)';

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        const s = beat + side * 0.15;
        const up = Math.sin(s);
        const tip = Math.sin(s - 0.69);
        const span = 52 * (1 - 0.12 * Math.abs(tip));
        const wx = span * 0.5, wy = 12 + up * 10;
        const ex = span, ey = -6 + tip * 23;
        const pt = (vx, vy) => [
          vx + (5 + vy * 0.16 - vx) * fold,
          vy + (5 - vx * 0.51 - vy) * fold,
        ];

        const pW = pt(wx, wy);
        const pC1 = pt(14, 6 + up * 9);
        const pE = pt(ex, ey);
        const pIn = pt(ex * 0.69, ey * 0.69 - 5);
        const pC2 = pt(24, -14 + up * 9);

        ctx.beginPath();
        ctx.moveTo(0, 6);
        ctx.quadraticCurveTo(pC1[0], pC1[1], pW[0], pW[1]);
        ctx.lineTo(pE[0], pE[1]);
        ctx.lineTo(pIn[0], pIn[1]);
        ctx.quadraticCurveTo(pC2[0], pC2[1], 3, -6);
        ctx.lineTo(6, -24 + 2 * Math.sin(s - 1));
        ctx.lineTo(0, -22);
        ctx.closePath();

        const grad = ctx.createLinearGradient(0, 4, span, 0);
        grad.addColorStop(0, ink);
        grad.addColorStop(0.55, slate);
        grad.addColorStop(1, ink);
        ctx.fillStyle = grad;
        ctx.fill();

        // Sunward leading-edge rim highlight
        const pRimEnd = pt(ex - 5, ey);
        ctx.beginPath();
        ctx.moveTo(0, 6);
        ctx.quadraticCurveTo(pC1[0], pC1[1], pW[0], pW[1]);
        ctx.lineTo(pRimEnd[0], pRimEnd[1]);
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = 'rgba(255,201,112,0.49)';
        ctx.stroke();
        ctx.restore();
      }

      // Body & head
      const r = 5.0;
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.bezierCurveTo(-8, -13, -8, 5, -r, 12);
      ctx.bezierCurveTo(-r, 12 + r, r, 13 + r, r, 11);
      ctx.quadraticCurveTo(10, -7, 0, -22);
      ctx.closePath();
      const bodyGrad = ctx.createLinearGradient(-r, 16, 2, 1);
      bodyGrad.addColorStop(0, slate);
      bodyGrad.addColorStop(1, ink);
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // Hooked beak
      ctx.beginPath();
      ctx.moveTo(-r + 1, 13);
      ctx.quadraticCurveTo(-r - 5, 12, -r - 4, 7);
      ctx.quadraticCurveTo(-r - 3, 10, -r + 2, 9);
      ctx.closePath();
      ctx.fillStyle = ink;
      ctx.fill();

      // Telegraph eye glint
      if (glint > 0) {
        const gGrad = ctx.createRadialGradient(-3, 12, 0, -3, 12, 9);
        gGrad.addColorStop(0, `rgba(255,201,112,${glint})`);
        gGrad.addColorStop(1, 'rgba(255,201,112,0)');
        ctx.fillStyle = gGrad;
        ctx.beginPath();
        ctx.arc(-3, 12, 9, 0, TAU);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(-6, 12);
        ctx.lineTo(-1, 12.6);
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = `rgba(255,220,145,${glint})`;
        ctx.stroke();
      }

      ctx.restore();
    }

    run() {
      const tick = (ts) => {
        if (!this.lastTs) this.lastTs = ts;
        const rawDt = (ts - this.lastTs) / 1000;
        this.lastTs = ts;
        const dt = Math.min(1 / 30, Math.max(0, rawDt));

        const t0 = performance.now();
        this.step(dt);
        this.render();
        const elapsed = performance.now() - t0;

        this.frameTimes.push(elapsed);
        if (this.frameTimes.length > 60) this.frameTimes.shift();
        this.avgFrameMs = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;

        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    const demo = new MurmurationDemo();
    demo.run();
  });
})();
