import { Box3, Color, PerspectiveCamera, Raycaster, Vector2, Vector3, Vector4, WebGLRenderTarget } from 'three';
import { FullscreenQuad, rawPass } from '../../../engine/fullscreen.js';
import { vaultOpening } from './layout.js';

const labels = {
  uk: { open: 'Відчинити сейф', close: 'Зачинити сейф', inside: 'Камера всередині', closing: 'Двері зачиняються', locking: 'Ригелі замикаються', locked: 'Сейф замкнено' },
  en: { open: 'Open vault', close: 'Close vault', inside: 'Interior camera', closing: 'Door closing', locking: 'Bolts locking', locked: 'Vault locked' },
  es: { open: 'Abrir la cámara acorazada', close: 'Cerrar la cámara acorazada', inside: 'Cámara interior', closing: 'Cerrando la puerta', locking: 'Accionando los cerrojos', locked: 'Cámara acorazada cerrada' },
};

const handleSamples = [
  [0, 0], [-4, 0], [4, 0], [0, -4], [0, 4], [-8, 0], [8, 0], [0, -8], [0, 8],
  [-5, -5], [-5, 5], [5, -5], [5, 5],
];
const feedSize = { width: 480, height: 270 };
const feedTail = 1.35;

/**
 * @param {import('three').Object3D} model
 * @param {import('three').Object3D} handle
 * @param {() => void} toggle
 * @param {(enabled: boolean) => void} setCameraLight
 */
export function createVaultPresentation(model, handle, toggle, setCameraLight) {
  const marker = document.createElement('button');
  marker.type = 'button';
  marker.className = 'vault-handle-hint';
  marker.hidden = true;
  const caption = document.createElement('span');
  marker.append(caption);
  marker.addEventListener('click', toggle);

  const overlay = document.createElement('aside');
  overlay.className = 'vault-camera-overlay';
  overlay.hidden = true;
  const title = document.createElement('div');
  title.className = 'vault-camera-title';
  const image = document.createElement('div');
  image.className = 'vault-camera-image';
  const status = document.createElement('div');
  status.className = 'vault-camera-status';
  status.setAttribute('role', 'status');
  overlay.append(title, image, status);
  document.body.append(marker, overlay);

  const interiorView = new PerspectiveCamera(49, feedSize.width / feedSize.height, 0.04, 1000);
  interiorView.position.copy(model.localToWorld(new Vector3(-7.95, 0.85, -0.75)));
  interiorView.lookAt(model.localToWorld(new Vector3(-1.6, vaultOpening.y, vaultOpening.z)));
  const target = new WebGLRenderTarget(feedSize.width, feedSize.height);
  const composite = rawPass(/* glsl */ `
precision highp float;
uniform sampler2D tFeed;
uniform float opacity;
in vec2 vUv;
out vec4 outColor;
void main() {
  vec3 linearColor = texture(tFeed, vUv).rgb;
  vec3 displayColor = mix(12.92 * linearColor, 1.055 * pow(linearColor, vec3(1.0 / 2.4)) - 0.055,
                         step(vec3(0.0031308), linearColor));
  outColor = vec4(displayColor, opacity);
}
`, { tFeed: { value: target.texture }, opacity: { value: 0 } }, { transparent: true });
  const quad = new FullscreenQuad(composite);
  const viewport = new Vector4();
  const clearColor = new Color();
  const localAnchor = handle.worldToLocal(new Box3().setFromObject(handle).getCenter(new Vector3()));
  const anchor = new Vector3();
  const projected = new Vector3();
  const eye = new Vector3();
  const point = new Vector2();
  const ray = new Raycaster();
  let visibilityDelay = 0;
  let visibleHandle = false;
  let wasMoving = false;
  let tail = 0;
  let fade = 0;

  return {
    /**
     * @param {number} dt
     * @param {import('three').Camera} view
     * @param {HTMLCanvasElement} canvas
     * @param {'open' | 'close' | null} action
     * @param {'closing' | 'locking' | 'locked' | null} phase
     */
    update(dt, view, canvas, action, phase) {
      const text = labels[document.documentElement.lang] ?? labels.en;
      if (action) {
        const rect = canvas.getBoundingClientRect();
        view.updateWorldMatrix(true, false);
        handle.localToWorld(anchor.copy(localAnchor));
        view.getWorldPosition(eye);
        projected.copy(anchor).project(view);
        const inView = anchor.distanceToSquared(eye) < 22 * 22 &&
          projected.z > -1 && projected.z < 1 && Math.abs(projected.x) < 0.94 && Math.abs(projected.y) < 0.9;
        visibilityDelay -= dt;
        if (!inView || visibilityDelay <= 0) {
          visibilityDelay = inView ? 0.12 : 0;
          visibleHandle = inView && handleSamples.some(([dx, dy]) => {
            point.set(projected.x + 2 * dx / rect.width, projected.y + 2 * dy / rect.height);
            ray.setFromCamera(point, view);
            return ray.intersectObject(model, true)[0]?.object === handle;
          });
        }
        marker.hidden = !visibleHandle;
        if (visibleHandle) {
          marker.style.left = rect.left + rect.width * (1 + projected.x) / 2 + 'px';
          marker.style.top = rect.top + rect.height * (1 - projected.y) / 2 + 'px';
          if (caption.textContent !== text[action]) caption.textContent = text[action];
        }
      } else {
        marker.hidden = true;
        visibilityDelay = 0;
      }

      const moving = phase === 'closing' || phase === 'locking';
      if (moving) tail = feedTail;
      else if (phase === 'locked') tail = wasMoving ? feedTail : Math.max(0, tail - dt);
      else tail = 0;
      wasMoving = moving;
      fade = tail > 0 ? Math.min(fade + dt * 5, 1, tail * 4) : 0;
      overlay.hidden = fade === 0;
      if (!overlay.hidden && phase) {
        overlay.style.opacity = String(fade);
        if (title.textContent !== text.inside) title.textContent = text.inside;
        if (status.textContent !== text[phase]) status.textContent = text[phase];
      }
    },
    /** @param {import('three').WebGLRenderer} renderer @param {import('three').Scene} scene */
    render(renderer, scene) {
      if (overlay.hidden) return;
      const rect = image.getBoundingClientRect();
      const canvas = renderer.domElement.getBoundingClientRect();
      const previousTarget = renderer.getRenderTarget();
      const previousAlpha = renderer.getClearAlpha();
      const previousReset = renderer.info.autoReset;
      renderer.getClearColor(clearColor);
      renderer.getViewport(viewport);
      renderer.info.autoReset = false;
      try {
        setCameraLight(true);
        renderer.setRenderTarget(target);
        renderer.setClearColor(0x10151c, 1);
        renderer.clear(true, true, false);
        renderer.render(scene, interiorView);
        renderer.setRenderTarget(null);
        renderer.setViewport(rect.left - canvas.left, canvas.bottom - rect.bottom, rect.width, rect.height);
        composite.uniforms.opacity.value = fade;
        quad.render(renderer, null);
      } finally {
        setCameraLight(false);
        renderer.setViewport(viewport);
        renderer.setRenderTarget(previousTarget);
        renderer.setClearColor(clearColor, previousAlpha);
        renderer.info.autoReset = previousReset;
      }
    },
    dispose() {
      marker.remove();
      overlay.remove();
      composite.dispose();
      target.dispose();
    },
  };
}
