import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Parse CLI args: node verify.mjs [--out shots/candidate.png] [--skip-build]
const args = process.argv.slice(2);
let outPath = path.join(__dirname, 'shots', 'candidate.png');
let skipBuild = false;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out' && args[i + 1]) {
    outPath = path.resolve(__dirname, args[i + 1]);
    i++;
  } else if (args[i] === '--skip-build') {
    skipBuild = true;
  }
}

const shotsDir = path.dirname(outPath);
fs.mkdirSync(shotsDir, { recursive: true });
const reportPath = path.join(__dirname, 'shots', 'last_verify.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wasm': 'application/wasm',
};

function runViteBuild() {
  const viteBin = path.join(__dirname, 'node_modules', 'vite', 'bin', 'vite.js');
  const res = spawnSync(process.execPath, [viteBin, 'build'], {
    cwd: __dirname,
    encoding: 'utf-8',
    timeout: 90_000,
  });
  return {
    ok: res.status === 0,
    stdout: (res.stdout || '').trim(),
    stderr: (res.stderr || '').trim(),
  };
}

function startStaticServer(distDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const full = path.resolve(distDir, rel);
      if (!full.startsWith(path.resolve(distDir))) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      fs.readFile(full, (err, data) => {
        if (err) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        const ext = path.extname(full).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

async function main() {
  const report = {
    ok: false,
    timestamp: new Date().toISOString(),
    buildOk: false,
    errors: [],
    warnings: [],
    metrics: null,
    pixelStats: null,
    outputImage: path.relative(__dirname, outPath).replace(/\\/g, '/'),
  };

  if (!skipBuild) {
    const build = runViteBuild();
    report.buildOk = build.ok;
    if (!build.ok) {
      report.errors.push(`Vite build failed:\n${build.stderr || build.stdout}`);
      fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
      console.log(JSON.stringify(report, null, 2));
      process.exit(1);
    }
  } else {
    report.buildOk = true;
  }

  const distDir = path.join(__dirname, 'dist');
  const { server, url } = await startStaticServer(distDir);
  let browser;

  try {
    // Use SwiftShader software WebGL so Playwright uses 0 MB of GPU VRAM
    // while Muse Glimmer 1.5 30B stays 100% offloaded on the GPU.
    browser = await chromium.launch({
      headless: true,
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
        '--no-sandbox',
      ],
    });

    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });

    page.on('console', (msg) => {
      const text = msg.text();
      if (msg.type() === 'error') {
        report.errors.push(`console.error: ${text}`);
      } else if (
        msg.type() === 'warning' &&
        /webgl|shader|three/i.test(text) &&
        !/GPU stall due to ReadPixels/i.test(text)
      ) {
        report.warnings.push(`console.warn: ${text}`);
      }
    });
    page.on('pageerror', (err) => {
      report.errors.push(`pageerror: ${err.message}`);
    });

    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForFunction(() => Boolean(window.__VERIFY__ && window.__VERIFY__.ready), {
      timeout: 20_000,
    });

    // Advance animation slightly so particles/thrusters settle into active state
    await page.evaluate(() => {
      window.__VERIFY__.advanceTime(0.6);
    });

    const metrics = await page.evaluate(() => window.__VERIFY__.getMetrics());
    report.metrics = metrics;

    const [cx, cy, cz] = metrics.shipBounds.center;
    const r = Math.min(Math.max(metrics.shipBounds.radius, 3.0), 40.0);

    // 4 angles framed automatically around the ship bounding sphere
    const views = [
      {
        label: '1. HERO 3/4',
        pos: [cx + r * 1.45, cy + r * 0.65, cz + r * 1.65],
        target: [cx, cy, cz],
      },
      {
        label: '2. STERN / ENGINES',
        pos: [cx - r * 1.35, cy + r * 0.45, cz - r * 1.75],
        target: [cx, cy, cz - r * 0.15],
      },
      {
        label: '3. DETAIL CLOSE-UP',
        pos: [cx + r * 0.95, cy + r * 0.45, cz + r * 0.35],
        target: [cx, cy + r * 0.12, cz],
      },
      {
        label: '4. TOP OVERVIEW',
        pos: [cx + r * 0.45, cy + r * 2.15, cz + r * 0.95],
        target: [cx, cy, cz],
      },
    ];

    const captured = [];
    for (const v of views) {
      await page.evaluate(
        ({ pos, target }) => {
          window.__VERIFY__.setCamera(pos, target);
          window.__VERIFY__.advanceTime(0.1);
        },
        { pos: v.pos, target: v.target }
      );
      const buf = await page.screenshot({ type: 'png' });
      captured.push({
        label: v.label,
        dataUrl: `data:image/png;base64,${buf.toString('base64')}`,
      });
    }

    // Stitch the 4 views into a single 1280x720 2x2 contact sheet + compute pixel health
    const stitchPage = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const stitchResult = await stitchPage.evaluate(async (items) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#05060b';
      ctx.fillRect(0, 0, 1280, 720);

      const slots = [
        [0, 0],
        [640, 0],
        [0, 360],
        [640, 360],
      ];

      for (let i = 0; i < items.length; i++) {
        const img = new Image();
        img.src = items[i].dataUrl;
        await img.decode();
        const [x, y] = slots[i];
        ctx.drawImage(img, x, y, 640, 360);

        // Subtle label badge (bottom-left so it never overlaps top-left HUD)
        ctx.fillStyle = 'rgba(8, 10, 16, 0.78)';
        ctx.fillRect(x + 10, y + 326, 175, 24);
        ctx.strokeStyle = 'rgba(220, 175, 95, 0.55)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 10, y + 326, 175, 24);
        ctx.fillStyle = '#f2d08b';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(items[i].label, x + 18, y + 342);
      }

      // Crosshair divider lines
      ctx.strokeStyle = 'rgba(220, 175, 95, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(640, 0);
      ctx.lineTo(640, 720);
      ctx.moveTo(0, 360);
      ctx.lineTo(1280, 360);
      ctx.stroke();

      // Sample pixels on Hero view (top-left quadrant) to detect black/white/blank renders
      const heroData = ctx.getImageData(0, 40, 640, 320).data;
      let sum = 0;
      let sumSq = 0;
      let nonDark = 0;
      let blownWhite = 0;
      const n = heroData.length / 4;
      for (let i = 0; i < heroData.length; i += 4) {
        const luma = 0.299 * heroData[i] + 0.587 * heroData[i + 1] + 0.114 * heroData[i + 2];
        sum += luma;
        sumSq += luma * luma;
        if (luma > 22) nonDark++;
        if (luma > 248) blownWhite++;
      }
      const mean = sum / n;
      const stdDev = Math.sqrt(Math.max(0, sumSq / n - mean * mean));

      return {
        pngBase64: canvas.toDataURL('image/png').replace(/^data:image\/png;base64,/, ''),
        pixelStats: {
          meanLuma: Number(mean.toFixed(2)),
          stdDevLuma: Number(stdDev.toFixed(2)),
          nonDarkRatio: Number((nonDark / n).toFixed(4)),
          blownWhiteRatio: Number((blownWhite / n).toFixed(4)),
        },
      };
    }, captured);

    fs.writeFileSync(outPath, Buffer.from(stitchResult.pngBase64, 'base64'));
    report.pixelStats = stitchResult.pixelStats;

    // Health checks
    if (stitchResult.pixelStats.stdDevLuma < 4.0 || stitchResult.pixelStats.nonDarkRatio < 0.015) {
      report.errors.push(
        `Render looks blank/black (nonDarkRatio=${stitchResult.pixelStats.nonDarkRatio}, stdDev=${stitchResult.pixelStats.stdDevLuma}).`
      );
    }
    if (stitchResult.pixelStats.blownWhiteRatio > 0.65) {
      report.errors.push(
        `Render looks overexposed/NaN-blown-out (blownWhiteRatio=${stitchResult.pixelStats.blownWhiteRatio}).`
      );
    }
    if (metrics.drawCalls > 650) {
      report.errors.push(`Too many draw calls (${metrics.drawCalls} > 650). Use InstancedMesh or merge geometries.`);
    }
    if (metrics.triangles > 750000) {
      report.errors.push(`Too many triangles (${metrics.triangles} > 750000).`);
    }

    report.ok = report.errors.length === 0;
  } catch (err) {
    report.errors.push(`Verification exception: ${err.message}`);
    report.ok = false;
  } finally {
    if (browser) await browser.close();
    server.close();
  }

  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ok ? 0 : 1);
}

main();
