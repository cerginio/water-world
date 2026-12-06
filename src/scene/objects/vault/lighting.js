import { Matrix4, Vector3 } from 'three';
import { vaultCollar, vaultDoor, vaultOpening, vaultPortalRadius, vaultRoom, vaultShell } from './layout.js';

// Coordinates in vault.glb before placement on the island.
const portalLighting = /* glsl */ `
uniform bool uVaultPortalEnabled;
uniform bool uVaultCameraLight;
uniform mat4 uVaultWorldToModel;
uniform vec3 uVaultSun;
uniform vec3 uVaultDoorCenter;
uniform vec3 uVaultDoorNormal;
varying vec3 vVaultPosition;
varying vec3 vVaultNormal;

const vec3 vaultPortal = vec3(${vaultShell.maxX}, ${vaultOpening.y}, ${vaultOpening.z});
const float vaultPortalRadius = ${vaultPortalRadius};
const float vaultCollarRadius = ${vaultCollar.radius};
const vec3 vaultRoomMin = vec3(${vaultRoom.minX}, ${vaultRoom.floorY}, ${vaultRoom.minZ});
const vec3 vaultRoomMax = vec3(${vaultRoom.maxX}, ${vaultRoom.ceilingY}, ${vaultRoom.maxZ});

float vaultPortalRay(vec3 point, vec3 ray) {
  if (ray.x <= 0.0001) return 0.0;
  // The receiver ring narrows the opening inside the front wall.
  float inner = max(0.0, (${vaultCollar.minX} - point.x) / ray.x);
  float collar = (${vaultCollar.maxX} - point.x) / ray.x;
  float outer = (vaultPortal.x - point.x) / ray.x;
  float outerEdge = length((point + ray * outer - vaultPortal).yz);
  float through = 1.0 - smoothstep(vaultPortalRadius - 0.04, vaultPortalRadius, outerEdge);
  if (collar >= 0.0) {
    float collarEdge = max(length((point + ray * inner - vaultPortal).yz),
                           length((point + ray * collar - vaultPortal).yz));
    through *= 1.0 - smoothstep(vaultCollarRadius - 0.04, vaultCollarRadius, collarEdge);
  }
  float towardDoor = dot(ray, uVaultDoorNormal);
  if (abs(towardDoor) > 0.0001) {
    float distanceToDoor = dot(uVaultDoorCenter - point, uVaultDoorNormal) / towardDoor;
    if (distanceToDoor > 0.0) {
      float doorEdge = length(point + ray * distanceToDoor - uVaultDoorCenter);
      through *= smoothstep(${vaultDoor.radius - 0.02}, ${vaultDoor.radius + 0.02}, doorEdge);
    }
  }
  return through;
}

void applyVaultLighting(inout ReflectedLight lighting) {
  if (!uVaultPortalEnabled) return;
  vec3 face = normalize(vVaultNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  // Start just off the face to include the inward side of the roof, walls and floor.
  vec3 point = vVaultPosition + face * 0.025;
  bool inRoom = all(greaterThan(point, vaultRoomMin - vec3(0.002)))
             && all(lessThan(point, vaultRoomMax + vec3(0.002)));
  bool inDoorway = point.x >= vaultRoomMax.x && point.x < vaultPortal.x && face.x < 0.35
                && length((point - vaultPortal).yz) <= vaultPortalRadius;
  if (!inRoom && !inDoorway) return;

  float openArea = 1.0 - abs(uVaultDoorNormal.x);
  float direct = 0.0;
  if (openArea > 0.00001) {
    direct = vaultPortalRay(point, normalize(mat3(uVaultWorldToModel) * uVaultSun));
  }
  vec3 toPortal = vaultPortal - point;
  float radiusSquared = vaultCollarRadius * vaultCollarRadius;
  // Approximate multiple reflections off the concrete once sky reaches the room.
  float sky = openArea * sqrt(radiusSquared / (radiusSquared + dot(toPortal, toPortal)));
  float facing = max(0.0, dot(face, normalize(toPortal)));
  float bounced = sky * mix(0.52, 1.0, facing);
  // Two nearby planes form an inside corner. Fade the reflected sky into
  // that contact, including at the independently textured faces' edges.
  if (inRoom) {
    vec3 edge = max(vec3(0.0), min(vVaultPosition - vaultRoomMin, vaultRoomMax - vVaultPosition));
    float joint = min(max(edge.x, edge.y), min(max(edge.y, edge.z), max(edge.x, edge.z)));
    bounced *= mix(0.22, 1.0, smoothstep(0.0, 0.065, joint));
  }
  lighting.directDiffuse *= direct;
  lighting.directSpecular *= direct;
  lighting.indirectDiffuse *= bounced;
  lighting.indirectSpecular *= bounced;
}
`;

/**
 * @param {import('three').Object3D} model
 * @param {Vector3} sunDirection Live world-space direction from the island sky.
 */
export function createVaultLighting(model, sunDirection) {
  const hinge = model.getObjectByName('door_hinge');
  if (!hinge) throw new Error('Vault GLB is missing the door hinge.');

  const closedCenter = hinge.worldToLocal(model.localToWorld(new Vector3(vaultDoor.x, vaultDoor.y, vaultDoor.z)));
  const hingeToModel = new Matrix4();
  const uniforms = {
    uVaultPortalEnabled: { value: true },
    uVaultCameraLight: { value: false },
    uVaultWorldToModel: { value: new Matrix4() },
    uVaultSun: { value: sunDirection },
    uVaultDoorCenter: { value: new Vector3() },
    uVaultDoorNormal: { value: new Vector3() },
  };

  return {
    setCameraLight(enabled) {
      uniforms.uVaultCameraLight.value = enabled;
    },
    setEnabled(enabled) {
      uniforms.uVaultPortalEnabled.value = enabled;
    },
    update() {
      hinge.updateWorldMatrix(true, false);
      const worldToModel = uniforms.uVaultWorldToModel.value.copy(model.matrixWorld).invert();
      hingeToModel.multiplyMatrices(worldToModel, hinge.matrixWorld);
      uniforms.uVaultDoorCenter.value.copy(closedCenter).applyMatrix4(hingeToModel);
      uniforms.uVaultDoorNormal.value.set(1, 0, 0).transformDirection(hingeToModel);
    },
    /** @param {import('three').Material} material */
    patchMaterial(material) {
      const compile = material.onBeforeCompile;
      const cacheKey = material.customProgramCacheKey();
      material.customProgramCacheKey = () => cacheKey + '-vault-portal';
      material.onBeforeCompile = (shader, renderer) => {
        compile.call(material, shader, renderer);
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', `#include <common>
uniform mat4 uVaultWorldToModel;
varying vec3 vVaultPosition;
varying vec3 vVaultNormal;`)
          .replace('#include <project_vertex>', `#include <project_vertex>
mat4 meshToVault = uVaultWorldToModel * modelMatrix;
vVaultPosition = (meshToVault * vec4(transformed, 1.0)).xyz;
vVaultNormal = mat3(meshToVault) * objectNormal;`);
        shader.fragmentShader = shader.fragmentShader
          .replace('void main() {', portalLighting + '\nvoid main() {')
          .replace('#include <aomap_fragment>', '#include <aomap_fragment>\napplyVaultLighting(reflectedLight);')
          .replace('#include <opaque_fragment>', `
if (uVaultCameraLight) {
  vec3 towardCamera = normalize(vViewPosition);
  float facing = max(0.0, dot(normal, towardCamera));
  float beam = smoothstep(0.74, 0.94, towardCamera.z);
  outgoingLight += beam * (diffuseColor.rgb * (0.08 + 0.44 * facing)
                 + vec3(0.04, 0.05, 0.07) * pow(facing, 4.0));
}
#include <opaque_fragment>`);
      };
    },
  };
}
