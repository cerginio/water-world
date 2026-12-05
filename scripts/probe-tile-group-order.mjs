import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const start = performance.now();
const base = process.env.PROBE_BASE ?? 'http://localhost:5199/';
const browser = await chromium.launch({ args: ['--use-angle=d3d11'] });

try {
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(new URL('?still&mobile', base).href);
  await page.waitForFunction(() => window.app?.renderer, null, { timeout: 90000 });

  const pixels = await page.evaluate(async () => {
    const url = '/src/tiles/TileGroupOrder.js';
    const source = await (await fetch(url)).text();
    const threeUrl = source.match(/from "([^"]*\/three\.js[^"]*)"/)[1];
    const THREE = await import(threeUrl);
    const { TileGroupOrder } = await import(url);
    const { renderer } = window.app;
    const order = new TileGroupOrder(renderer);
    const scene = new THREE.Scene();
    const scale = 10;
    const camera = new THREE.OrthographicCamera(-2, 14, 2, -2, 0.1, 25);
    camera.position.set(0, 10, 0);
    camera.up.set(0, 0, -1);
    camera.lookAt(0, 0, 0);
    const target = new THREE.WebGLRenderTarget(16 * scale, 4 * scale);

    function road(x, levels, topColor, earlierGroups = 0) {
      const count = levels.length * 4;
      const positions = new Float32Array(count * 6), colors = new Float32Array(positions.length);
      const indices = [], ranges = [];
      const ranks = new Map(Array.from({ length: earlierGroups }, (_, i) => [200 + i, i + 1]));
      const corners = [-1, -1, -1, 1, 1, -1, 1, 1];
      for (let rank = 0; rank < levels.length; rank++) {
        const firstVertex = rank * 4, firstIndex = rank * 12;
        const groupId = 100 - rank; // authored order and numeric IDs disagree
        ranks.set(groupId, ranks.size + 1);
        ranges.push({ firstVertex, vertexCount: 4, firstIndex, topIndexCount: 6, sourceRef: { groupId } });
        const a = firstVertex + count;
        indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
        const b = firstVertex;
        indices.push(b, b + 2, b + 1, b + 2, b + 3, b + 1);
        for (const [layer, offset] of [[0, -0.2], [1, 0]]) {
          const color = rank === levels.length - 1 ? topColor : [1, 0, 0];
          for (let j = 0; j < 4; j++) {
            const i = (layer * count + firstVertex + j) * 3;
            positions.set([x + corners[j * 2], levels[rank] + offset, corners[j * 2 + 1]], i);
            colors.set(color, i);
          }
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geometry.setIndex(indices);
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        vertexColors: true, toneMapped: false, side: THREE.DoubleSide,
      }));
      order.add(mesh, { geometry, groupOrder: { ranges, ranks } });
      scene.add(mesh);
    }

    road(0, [1, 0], [0, 0, 1]);
    road(0.8, [-1, -1, -1], [1, 1, 0]);
    road(3, [1, 0], [0, 1, 1]);
    road(6, [1, 0], [1, 0, 1]);
    road(9, [1, 0], [1, 1, 1]);
    road(12, [1, 0], [0, 0, 1], 30718);
    const object = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 1), new THREE.MeshBasicMaterial({
      color: 0x00ff00, toneMapped: false,
    }));
    object.rotation.x = -Math.PI / 2;
    object.position.set(-0.5, 0.5, 0);
    scene.add(object);

    function draw(sorted) {
      renderer.setRenderTarget(target);
      renderer.setClearColor(0, 1);
      renderer.clear();
      if (sorted) order.render(scene, camera);
      else renderer.render(scene, camera);
    }
    function pixel(x) {
      const rgba = new Uint8Array(4);
      renderer.readRenderTargetPixels(target, Math.floor((x + 2) * scale), 2 * scale, 1, 1, rgba);
      return [...rgba.subarray(0, 3)];
    }
    draw(false);
    const before = pixel(0);
    draw(true);
    const result = { before, stroke: pixel(0), object: pixel(-0.5), frameOverlap: pixel(0.5),
      nextFrame: pixel(1.5), firstBatch: [pixel(3), pixel(6)], secondBatch: pixel(9), packed: pixel(12) };
    renderer.setRenderTarget(null);
    order.dispose();
    target.dispose();
    for (const mesh of scene.children) { mesh.material.dispose(); mesh.geometry.dispose(); }
    return result;
  });

  assert.deepEqual(errors, [], 'renders without WebGL or page errors');
  assert.deepEqual(pixels, { before: [255, 0, 0], stroke: [0, 0, 255], object: [0, 255, 0],
    frameOverlap: [0, 0, 255], nextFrame: [255, 255, 0], firstBatch: [[0, 255, 255], [255, 0, 255]],
    secondBatch: [255, 255, 255], packed: [0, 0, 255] });
  console.log(JSON.stringify({ pixels, seconds: (performance.now() - start) / 1000 }));
} finally {
  await browser.close();
}
