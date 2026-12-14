/**
 * Deterministic Multi-Worker Chrome 158 (WebGL2+Canvas2D) -> FFmpeg Broadcast Render Pipeline
 * Renders 1920x1080 @ 30fps MP4 (Master + Mac/iOS Web Streaming Editions)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PLAYWRIGHT_PATH = 'C:/Users/bobo/.gemini/antigravity/brain/ad6cdb8d-3f01-438d-9731-e0c207038bec/scratch/qa_tools/node_modules/playwright-core';
const CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FFMPEG_PATH = 'C:/Users/bobo/AppData/Local/Python/pythoncore-3.15-64/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe';

const pw = require(PLAYWRIGHT_PATH);

function parseArgs(argv) {
  const out = { workers: 3, jpegQuality: 0.98 };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
      out[k] = v;
    }
  }
  out.workers = Math.max(1, parseInt(out.workers, 10) || 3);
  out.jpegQuality = parseFloat(out.jpegQuality) || 0.98;
  return out;
}

function getMime(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const map = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml'
  };
  return map[ext] || 'application/octet-stream';
}

function runFFmpeg(args, label = 'ffmpeg') {
  return new Promise((resolve, reject) => {
    const proc = spawn(FFMPEG_PATH, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let errBuf = '';
    proc.stderr.on('data', d => { errBuf += d.toString(); });
    proc.on('close', code => {
      if (code === 0) resolve(errBuf);
      else reject(new Error(`${label} failed (code ${code}):\n${errBuf.slice(-1500)}`));
    });
  });
}

async function main() {
  const args = parseArgs(process.argv);
  const timelinePath = path.resolve(args.timeline);
  const engineDir = __dirname;
  const projectRoot = path.resolve(engineDir, '..', '..');
  const workDir = path.resolve(engineDir, '..', '_work');
  fs.mkdirSync(workDir, { recursive: true });

  const timeline = JSON.parse(fs.readFileSync(timelinePath, 'utf-8'));
  const rmsPayload = args.rms && fs.existsSync(args.rms)
    ? JSON.parse(fs.readFileSync(args.rms, 'utf-8'))
    : { fps: timeline.fps || 30, tracks: {} };

  const fps = timeline.fps || 30;
  const totalFrames = Math.round(timeline.duration * fps);
  const numWorkers = Math.min(args.workers, Math.max(1, Math.floor(totalFrames / 30)));
  console.log(`[Render] Timeline: ${path.basename(timelinePath)} | ${timeline.duration.toFixed(2)}s (${totalFrames} frames @ ${fps}fps) | Workers: ${numWorkers}`);

  // Spawn one FFmpeg chunk encoder per worker
  const workerStreams = new Map();
  const chunkFiles = [];
  const chunkProcs = [];

  for (let w = 0; w < numWorkers; w++) {
    const chunkPath = path.join(workDir, `chunk_${w}.mp4`);
    chunkFiles.push(chunkPath);
    const ffArgs = [
      '-y', '-loglevel', 'error',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(fps),
      '-i', '-',
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-crf', '14',
      '-pix_fmt', 'yuv420p',
      '-g', String(fps * 2),
      chunkPath
    ];
    const proc = spawn(FFMPEG_PATH, ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
    let errText = '';
    proc.stderr.on('data', d => { errText += d.toString(); });
    const donePromise = new Promise((res, rej) => {
      proc.on('close', code => code === 0 ? res() : rej(new Error(`Chunk ${w} ffmpeg failed (${code}): ${errText}`)));
    });
    workerStreams.set(String(w), { proc, framesWritten: 0 });
    chunkProcs.push(donePromise);
  }

  // Local HTTP server serving engine/, V2 project assets, and receiving streamed frame buffers
  const server = http.createServer((req, res) => {
    const urlObj = new URL(req.url, 'http://127.0.0.1');
    const p = decodeURIComponent(urlObj.pathname);

    if (req.method === 'POST' && p.startsWith('/frame/')) {
      const wid = p.split('/')[2];
      const entry = workerStreams.get(wid);
      if (!entry) { res.writeHead(404); res.end('no worker'); return; }
      const chunks = [];
      req.on('data', c => chunks.push(c));
      req.on('end', () => {
        const buf = Buffer.concat(chunks);
        entry.framesWritten++;
        const ok = entry.proc.stdin.write(buf);
        if (!ok) {
          entry.proc.stdin.once('drain', () => { res.writeHead(200); res.end('ok'); });
        } else {
          res.writeHead(200); res.end('ok');
        }
      });
      return;
    }

    // Serve static files from engine/ or projectRoot (/project/...)
    let filePath = null;
    if (p.startsWith('/project/')) {
      filePath = path.join(projectRoot, p.slice('/project/'.length));
    } else {
      const rel = p === '/' ? 'render_engine.html' : p.replace(/^\/+/, '');
      filePath = path.join(engineDir, rel);
    }

    if (filePath && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      res.writeHead(200, { 'Content-Type': getMime(filePath) });
      fs.createReadStream(filePath).pipe(res);
    } else {
      res.writeHead(404);
      res.end('Not found: ' + p);
    }
  });

  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const tStart = Date.now();
  const browser = await pw.chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--enable-webgl', '--ignore-gpu-blocklist', '--disable-dev-shm-usage']
  });

  try {
    // Partition frames cleanly across workers
    const ranges = [];
    const baseCount = Math.floor(totalFrames / numWorkers);
    let cursor = 0;
    for (let w = 0; w < numWorkers; w++) {
      const cnt = w === numWorkers - 1 ? totalFrames - cursor : baseCount;
      ranges.push({ w, startF: cursor, endF: cursor + cnt });
      cursor += cnt;
    }

    // Run all worker pages concurrently!
    await Promise.all(ranges.map(async ({ w, startF, endF }) => {
      const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
      page.on('pageerror', err => console.error(`[Worker ${w} pageerror]`, err));
      await page.goto(`${baseUrl}/render_engine.html`, { waitUntil: 'networkidle' });
      const initRes = await page.evaluate(
        ([tl, rms]) => window.initMovie(tl, rms),
        [timeline, rmsPayload]
      );
      console.log(`[Worker ${w}] Initialized (${initRes.loadedAssets} assets) -> frames [${startF}..${endF})`);

      await page.evaluate(async ({ wid, sF, eF, q, url }) => {
        const canvas = document.getElementById('out-canvas');
        for (let f = sF; f < eF; f++) {
          window.renderFrame(f);
          const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', q));
          const resp = await fetch(`${url}/frame/${wid}`, { method: 'POST', body: blob });
          if (!resp.ok) throw new Error('Frame upload failed at ' + f);
        }
      }, { wid: String(w), sF: startF, eF: endF, q: args.jpegQuality, url: baseUrl });

      // Close FFmpeg stdin for this chunk
      workerStreams.get(String(w)).proc.stdin.end();
      await page.close();
      console.log(`[Worker ${w}] Completed ${endF - startF} frames.`);
    }));

    await Promise.all(chunkProcs);
  } finally {
    await browser.close();
    server.close();
  }

  const renderSec = ((Date.now() - tStart) / 1000).toFixed(1);
  console.log(`[Render] All ${totalFrames} frames rendered in ${renderSec}s (${(totalFrames / parseFloat(renderSec)).toFixed(1)} fps effective)!`);

  // Losslessly concatenate chunk MP4s into intermediate silent video
  const concatList = path.join(workDir, 'concat.txt');
  fs.writeFileSync(concatList, chunkFiles.map(f => `file '${f.replace(/\\/g, '/')}'`).join('\n'), 'utf-8');
  const rawVideo = path.join(workDir, 'combined_video.mp4');
  await runFFmpeg(['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', concatList, '-c', 'copy', rawVideo], 'concat');

  const audioPath = args.audio && fs.existsSync(args.audio) ? path.resolve(args.audio) : null;

  // 1. Export High-Bitrate Master MP4 (if requested)
  if (args['out-master']) {
    const outMaster = path.resolve(args['out-master']);
    const ffMaster = ['-y', '-loglevel', 'error', '-i', rawVideo];
    if (audioPath) ffMaster.push('-i', audioPath);
    ffMaster.push(
      '-map', '0:v:0',
      ...(audioPath ? ['-map', '1:a:0'] : []),
      '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.1',
      '-preset', 'medium', '-crf', '16',
      '-pix_fmt', 'yuv420p',
      '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      ...(audioPath ? ['-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-ac', '2', '-shortest'] : []),
      '-movflags', '+faststart',
      outMaster
    );
    await runFFmpeg(ffMaster, 'master-encode');
    const mb = (fs.statSync(outMaster).size / (1024 * 1024)).toFixed(2);
    console.log(`[Export] Master 1080p MP4: ${outMaster} (${mb} MB)`);
  }

  // 2. Export Streaming-Optimized Web MP4 (50~65 MB target for Mac & iPhone Safari + GitHub < 100 MB!)
  if (args['out-web']) {
    const outWeb = path.resolve(args['out-web']);
    const dur = Math.max(5, timeline.duration);
    // Aim for ~58 MB on a ~3.5-4 min movie (proportional bitrate ~2050k-2350k, clamped cleanly!)
    const targetMB = Math.min(62, Math.max(4, dur * 0.265));
    const totalKbps = (targetMB * 8192) / dur;
    const audioKbps = audioPath ? 160 : 0;
    const videoKbps = Math.max(1200, Math.min(2600, Math.round(totalKbps - audioKbps)));

    const ffWeb = ['-y', '-loglevel', 'error', '-i', rawVideo];
    if (audioPath) ffWeb.push('-i', audioPath);
    ffWeb.push(
      '-map', '0:v:0',
      ...(audioPath ? ['-map', '1:a:0'] : []),
      '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.1',
      '-preset', 'slow',
      '-b:v', `${videoKbps}k`,
      '-maxrate', `${Math.round(videoKbps * 1.45)}k`,
      '-bufsize', `${Math.round(videoKbps * 3.0)}k`,
      '-pix_fmt', 'yuv420p',
      '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-g', '60',
      ...(audioPath ? ['-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2', '-shortest'] : []),
      '-movflags', '+faststart',
      outWeb
    );
    await runFFmpeg(ffWeb, 'web-encode');
    const mb = (fs.statSync(outWeb).size / (1024 * 1024)).toFixed(2);
    console.log(`[Export] Web 1080p MP4: ${outWeb} (${mb} MB @ ${videoKbps}k video)`);
  }

  console.log('[Render] Pipeline complete!');
}

main().catch(err => {
  console.error('[Render ERROR]', err);
  process.exit(1);
});
