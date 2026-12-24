import * as THREE from 'three';

// A vertical rain shadow of the actual buildings, independent of walk floors.
// Render once into a CPU height field shared by the lens and world-space rain.
export function shelter(roots) {
  const n = 2048, scale = 2;
  const grid = new Float32Array(n*n).fill(-100);
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone();
  for (const root of roots) {
    root.updateWorldMatrix(true, true);
    root.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || o.material.transparent) return;
      const {index, attributes:{position}} = o.geometry;
      function point(v,i) {
        v.fromBufferAttribute(position,index ? index.getX(i) : i).applyMatrix4(o.matrixWorld);
        v.x = v.x*scale+n/2-.5; v.z = v.z*scale+n/2-.5;
      }
      for(let i=0;i<(index??position).count;i+=3) {
        point(a,i); point(b,i+1); point(c,i+2);
        const x0=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x))), x1=Math.min(n-1,Math.max(a.x,b.x,c.x));
        const z0=Math.max(0,Math.ceil(Math.min(a.z,b.z,c.z))), z1=Math.min(n-1,Math.max(a.z,b.z,c.z));
        if(x0>x1 || z0>z1) continue;
        b.sub(a); c.sub(a);
        const d=b.x*c.z-b.z*c.x;
        if(Math.abs(d)<1e-8) continue;
        for(let z=z0;z<=z1;z++) for(let x=x0;x<=x1;x++) {
          const u=((x-a.x)*c.z-(z-a.z)*c.x)/d, v=((z-a.z)*b.x-(x-a.x)*b.z)/d;
          if(u>=0 && v>=0 && u+v<=1) grid[z*n+x]=Math.max(grid[z*n+x],a.y+b.y*u+c.y*v);
        }
      }
    });
  }
  const texture=new THREE.DataTexture(grid,n,n,THREE.RedFormat,THREE.FloatType);
  texture.needsUpdate=true;
  return {texture, extent:n/scale, covered({x,y,z}) {
    return y<grid[Math.floor(z*scale+n/2)*n+Math.floor(x*scale+n/2)];
  }};
}

export function downpour(roots, interior) {
  const roof=shelter(roots), geo=new THREE.BufferGeometry();
  const points=[];
  for(let i=0;i<24000;i++) {
    const x=Math.random(),y=Math.random(),z=Math.random();
    points.push(x,y,z,x,y,z);
  }
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  const motion=new THREE.Vector3();
  const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{strength:{value:0},motion:{value:motion}, roofs:{value:roof.texture}, extent:{value:roof.extent}},
    vertexShader:`uniform vec3 motion; varying vec3 vWorld;
      void main() {
        vec3 span=vec3(44.,26.,44.);
        vec3 end=vec3(.39,-.52,.13)*float(gl_VertexID%2);
        vWorld=mod(position*span+motion-cameraPosition+.5*span,span)-.5*span+cameraPosition+end;
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
      }`,
    fragmentShader:`uniform float strength; uniform sampler2D roofs; uniform float extent; varying vec3 vWorld;
      void main() {
        if(vWorld.y<max(0.,texture2D(roofs,vWorld.xz/extent+.5).r)) discard;
        float d=distance(vWorld,cameraPosition);
        gl_FragColor=vec4(.54,.71,.86,strength*.27*smoothstep(.35,2.,d)*(1.-smoothstep(8.,22.,d)));
      }`});
  // Vault models load separately and are absent from the static roof atlas.
  interior.clipWater(mat);
  const mesh=new THREE.LineSegments(geo,mat);
  mesh.name='Lagoon rain'; mesh.frustumCulled=false;
  return {mesh,motion,covered:p=>interior.dryAt(p)||roof.covered(p),dispose(){mesh.removeFromParent();roof.texture.dispose();geo.dispose();mat.dispose();}};
}
