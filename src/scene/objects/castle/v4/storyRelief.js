import * as THREE from 'three';
import { fetchTileSource, compileTileSource } from '../../../../tiles/tilecraftLoader.js';

// Keep the compiler's meshes in the same scene. XZ artwork faces out of the wall;
// each frame is centred separately so an author's sheet layout never moves the walker.
export async function storyRelief(payload, signal) {
  const source = await fetchTileSource(payload, {signal});
  signal.throwIfAborted();
  const compiled = await compileTileSource(source);
  const root = new THREE.Group(), materials = new Set();
  root.name = 'Gallery:' + source.id;
  root.position.z = .04;
  const dispose = () => {
    root.removeFromParent();
    for (const material of materials) material.dispose();
    compiled.scope.dispose();
  };
  try {
    signal.throwIfAborted();
    const frames = new Map(source.model.frames.map(f => [f.id, new THREE.Group()]));
    for (const record of compiled.records) {
      const frame = frames.get(record.frameId);
      if (!frame || !record.hasGeometry || !['instances','road'].includes(record.kind)) continue;
      const mesh = record.mesh;
      const material = new THREE.MeshBasicMaterial({ color:mesh.material.color,
        vertexColors: !!mesh.geometry.attributes.color, toneMapped:false });
      materials.add(material);
      mesh.material = material;
      frame.add(mesh);
    }
    for (const frame of frames.values()) {
      if (!frame.children.length) continue;
      const bounds = new THREE.Box3().setFromObject(frame);
      const size = bounds.getSize(new THREE.Vector3());
      const k = Math.min(7.5/size.x, 3.6/size.z);
      if (!(k > 0 && Number.isFinite(k))) continue;
      const centre = bounds.getCenter(new THREE.Vector3());
      frame.rotation.x = Math.PI/2;
      frame.scale.set(k, Math.min(k,.1/Math.max(.001,size.y)), k);
      frame.position.set(-centre.x*k, centre.z*k, -bounds.min.y*frame.scale.y);
      frame.visible = !root.children.length;
      root.add(frame);
    }
    if (!root.children.length) throw new Error('Empty story');
    return {root, dispose, source, index:0};
  } catch (error) { dispose(); throw error; }
}
