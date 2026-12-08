import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { exteriorTour } from '../../../src/scene/objects/castle/tourRoutes.js';

const base = process.env.CASTLE_TOUR_URL ?? 'http://localhost:5199/';
const root = resolve(process.env.CASTLE_TOUR_OUT ?? 'D:/temp');
const url = new URL('?map=lagoon&castle-preview', base).href;
const viewport = { width: 1280, height: 800 };
const browser = await chromium.launch({ channel: process.env.CASTLE_CHROME_CHANNEL || undefined, args: ['--use-angle=d3d11'] });
try {
  const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text());
  });
  await page.goto(url);
  const gate = page.locator('[data-castle-tour="main-gate"]');
  await gate.waitFor({ timeout: 30000 });
  const initial = await page.evaluate(() => window.app.rig.pose());
  await page.evaluate(() => {
    const { castleTours, renderer, rig } = window.app;
    const canvas = renderer.domElement;
    window.castleTourCapture = new Promise((resolve, reject) => {
      const stream = canvas.captureStream(30);
      const mimeType = ['video/webm;codecs=vp8', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 7_000_000 });
      const shots = [], chunks = [];
      const cleanup = () => { off(); clearTimeout(timeout); stream.getTracks().forEach(t => t.stop()); };
      const timeout = setTimeout(() => { cleanup(); reject(new Error('Flyover capture timed out')); }, 90000);
      recorder.ondataavailable = ({ data }) => { if (data.size) chunks.push(data); };
      recorder.onerror = () => { cleanup(); reject(new Error('MediaRecorder failed')); };
      recorder.onstop = () => {
        cleanup();
        const reader = new FileReader();
        reader.onerror = () => reject(reader.error);
        reader.onload = () => resolve({ shots, video: reader.result, size: [canvas.width, canvas.height], restored: rig.pose() });
        reader.readAsDataURL(new Blob(chunks, { type: 'video/webm' }));
      };
      const off = castleTours.observe(event => {
        if (event.type === 'start') recorder.start();
        if (event.type === 'frame' && event.mark) {
          shots.push({ id: event.mark, seconds: event.elapsed, pose: rig.pose(), png: canvas.toDataURL('image/png') });
        }
        if (event.type === 'end') {
          if (recorder.state === 'recording') recorder.stop();
          if (!event.completed) reject(new Error('Flyover interrupted'));
        }
      });
    });
    // Playwright is attached after clicking. Prevent early rejection from escaping as pageerror.
    window.castleTourCapture.catch(() => {});
  });
  await gate.click();
  const { shots, video, size, restored } = await page.evaluate(() => window.castleTourCapture);
  assert.deepEqual(restored, initial, 'the camera returned to its pre-tour pose');
  assert.deepEqual(shots.map(s => ({ id: s.id, at: s.seconds })), exteriorTour.marks);
  assert.deepEqual(errors, []);
  const data = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
  const clip = data(video);
  assert.ok(clip.length > 10_000 && clip.readUInt32BE(0) === 0x1a45dfa3, 'expected a non-empty WebM');
  await mkdir(root, { recursive: true });
  const out = await mkdtemp(join(root, 'castle-tour-'));
  const frames = await Promise.all(shots.map(async ({ png, ...shot }, i) => {
    const file = `${String(i + 1).padStart(2, '0')}-${shot.id}.png`;
    const bytes = data(png);
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], size);
    await writeFile(join(out, file), bytes);
    return { file, ...shot };
  }));
  const videoFile = 'exterior.webm';
  await writeFile(join(out, videoFile), clip);
  await writeFile(join(out, 'report.json'), JSON.stringify({ url, size, videoFile, frames }, null, 2));
  console.log(JSON.stringify({ out, shots: frames.length, size, videoFile, bytes: clip.length }));
} finally { await browser.close(); }
