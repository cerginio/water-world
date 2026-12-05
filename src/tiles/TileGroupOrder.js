import * as THREE from 'three';
import { patchTileMaterial } from './TileMaterial.js';

const CHANNELS = 4;
const MAX_HALF_RANK = 30719;
const NO_ORDER = -1;
const PACKED_ORDER = -2;

function patchOrder(material, fragment, uniforms) {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aGroupOrder;
varying float vGroupOrder;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vGroupOrder = aGroupOrder;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
varying float vGroupOrder;`);
    shader.fragmentShader = fragment(shader.fragmentShader);
  };
  material.customProgramCacheKey = () => `${key}-${fragment.name}`;
}

function writeOrder(source) {
  return source.replace('#include <common>', `#include <common>
uniform int uOrderChannel;`).replace('#include <opaque_fragment>', `
vec4 order = vec4(0.0);
order[uOrderChannel] = vGroupOrder;
gl_FragColor = order;`);
}

function writePackedOrder(source) {
  return source.replace('#include <common>', `#include <common>
uniform float uOrderDepthStep;`).replace('#include <opaque_fragment>', `
float rank = round(vGroupOrder);
vec3 bytes = mod(floor(rank / vec3(1.0, 256.0, 65536.0)), 256.0);
gl_FragColor = vec4(bytes / 255.0, 1.0);
gl_FragDepth = 1.0 - rank * uOrderDepthStep;`);
}

function applyOrder(source) {
  return source.replace('#include <common>', `#include <common>
uniform highp sampler2D uGroupOrder;
uniform int uOrderChannel;`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (uOrderChannel != ${NO_ORDER}) {
  vec4 order = texelFetch(uGroupOrder, ivec2(gl_FragCoord.xy), 0);
  float rank = vGroupOrder;
  if (uOrderChannel == ${PACKED_ORDER}) {
    float winner = dot(round(order.rgb * 255.0), vec3(1.0, 256.0, 65536.0));
    if (winner > round(rank)) discard;
  } else if (order[uOrderChannel] > rank * 1.00001) discard;
}`);
}

function makeCaps(part) {
  const geometry = part.geometry;
  const { ranges, ranks } = part.groupOrder;
  const count = geometry.attributes.position.count;
  const half = count / 2;
  const order = new Float32Array(count);
  const indices = [];
  const source = geometry.index.array;
  for (const range of ranges) {
    // Consecutive positive binary16 encodings preserve distinct ranks past 2,048 groups.
    // Large layers use an exact packed rank in a dedicated target.
    const ordinal = ranks.get(range.sourceRef.groupId);
    const rank = ranks.size > MAX_HALF_RANK ? ordinal : THREE.DataUtils.fromHalfFloat(1024 + ordinal);
    order.fill(rank, range.firstVertex, range.firstVertex + range.vertexCount);
    order.fill(rank, range.firstVertex + half, range.firstVertex + half + range.vertexCount);
    for (let i = range.firstIndex; i < range.firstIndex + range.topIndexCount; i++) indices.push(source[i]);
  }
  geometry.setAttribute('aGroupOrder', new THREE.BufferAttribute(order, 1));
  const caps = new THREE.BufferGeometry();
  for (const name of ['position', 'aGroupOrder', 'aTile', 'aOffset', 'aSurfaceOffset']) {
    const attribute = geometry.getAttribute(name);
    if (attribute) caps.setAttribute(name, attribute);
  }
  caps.setIndex(indices);
  return caps;
}

function visibleIn(mesh, camera) {
  if (!mesh.layers.test(camera.layers)) return false;
  for (let object = mesh; object; object = object.parent) if (!object.visible) return false;
  return mesh.parent !== null;
}

// Each channel holds one frame/layer's highest group at each pixel. This pass
// has no depth buffer: MAX blending records order without mixing it with Y.
// Below a later cap, discard the older prism's walls and back face as well:
// they can be physically higher and show through the hole left by its cap.
// Visible geometry keeps its real depth against the rest of the scene.
export class TileGroupOrder {
  constructor(renderer) {
    this.renderer = renderer;
    this.entries = new Set();
    this.caps = new WeakMap();
    this.batches = { main: [], reflection: [] };
    this.packedBatches = { main: [], reflection: [] };
    this.frustum = new THREE.Frustum();
    this.projection = new THREE.Matrix4();
    this.clearColor = new THREE.Color();
  }

  add(mesh, part, simulation = null) {
    if (!part.groupOrder || mesh.material.transparent) return;
    const drawMaterial = mesh.material;
    let geometry = this.caps.get(part);
    if (!geometry) {
      geometry = makeCaps(part);
      this.caps.set(part, geometry);
      part.geometry.addEventListener('dispose', () => geometry.dispose());
    }
    const packed = part.groupOrder.ranks.size > MAX_HALF_RANK;
    const material = new THREE.MeshBasicMaterial({ depthTest: packed, depthWrite: packed,
      toneMapped: false, transparent: !packed, blending: packed ? THREE.NoBlending : THREE.CustomBlending,
      blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    if (simulation) patchTileMaterial(material, simulation);
    const maskChannel = { value: 0 };
    if (packed) patchOrder(material, writePackedOrder, { uOrderDepthStep: { value: 1 / (part.groupOrder.ranks.size + 1) } });
    else patchOrder(material, writeOrder, { uOrderChannel: maskChannel });
    const proxy = new THREE.Mesh(geometry, material);
    proxy.frustumCulled = false;
    proxy.matrixAutoUpdate = false;
    const shadeChannel = { value: NO_ORDER }, texture = { value: null };
    patchOrder(drawMaterial, applyOrder, { uOrderChannel: shadeChannel, uGroupOrder: texture });
    const entry = { mesh, proxy, drawMaterial, packed, maskChannel, shadeChannel, texture };
    this.entries.add(entry);
    const dispose = () => {
      this.entries.delete(entry);
      proxy.removeFromParent();
      material.dispose();
      drawMaterial.removeEventListener('dispose', dispose);
    };
    drawMaterial.addEventListener('dispose', dispose);
  }

  render(scene, camera, view = 'main') {
    const { renderer } = this;
    const destination = renderer.getRenderTarget();
    if (!destination || !this.entries.size) return renderer.render(scene, camera);
    camera.updateWorldMatrix(true, false);
    this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const visible = [];
    for (const entry of this.entries) {
      const { mesh } = entry;
      if (mesh.material !== entry.drawMaterial || !visibleIn(mesh, camera)) continue;
      mesh.updateWorldMatrix(true, false);
      if (!mesh.frustumCulled || this.frustum.intersectsObject(mesh)) visible.push(entry);
    }
    if (!visible.length) return renderer.render(scene, camera);

    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clearColor);
    renderer.setClearColor(0, 0);
    try {
      this.renderMasks(visible.filter(entry => !entry.packed), this.batches[view], destination, camera, false);
      this.renderMasks(visible.filter(entry => entry.packed), this.packedBatches[view], destination, camera, true);
      renderer.setRenderTarget(destination);
      renderer.setClearColor(this.clearColor, alpha);
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(destination);
      renderer.setClearColor(this.clearColor, alpha);
      for (const entry of visible) entry.shadeChannel.value = NO_ORDER;
    }
  }

  renderMasks(entries, batches, destination, camera, packed) {
    const channels = packed ? 1 : CHANNELS;
    for (let i = 0; i < entries.length; i += channels) {
      const batch = batches[i / channels] ??= {
        scene: new THREE.Scene(),
        target: new THREE.WebGLRenderTarget(1, 1, { type: packed ? THREE.UnsignedByteType : THREE.HalfFloatType,
          minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: packed }),
      };
      batch.target.setSize(destination.width, destination.height);
      batch.scene.clear();
      for (const [channel, entry] of entries.slice(i, i + channels).entries()) {
        entry.proxy.matrix.copy(entry.mesh.matrixWorld);
        entry.proxy.matrixWorldNeedsUpdate = true;
        entry.proxy.layers.mask = entry.mesh.layers.mask;
        batch.scene.add(entry.proxy);
        entry.maskChannel.value = channel;
        entry.shadeChannel.value = packed ? PACKED_ORDER : channel;
        entry.texture.value = batch.target.texture;
      }
      this.renderer.setRenderTarget(batch.target);
      this.renderer.clear(true, packed, false);
      this.renderer.render(batch.scene, camera);
    }
  }

  dispose() {
    for (const batches of [...Object.values(this.batches), ...Object.values(this.packedBatches)]) {
      for (const { target, scene } of batches) { target.dispose(); scene.clear(); }
      batches.length = 0;
    }
  }
}
