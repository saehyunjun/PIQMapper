import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** Load a model centred at 0,0,0 with its longest side 1 long and the side seen in the photo facing +z. `built` is a model made from a guide. */
export async function loadObject(url, built = false) {
  const { scene } = await new GLTFLoader().loadAsync(url);
  scene.traverse((n) => {
    for (const t of [n.material?.map, n.material?.metalnessMap, n.material?.roughnessMap]) if (t) {
      if (built) { t.anisotropy = 8; continue; } // one whole picture per part, so mipmaps are safe and keep fine print clean
      t.generateMipmaps = false; // the texture is many small patches side by side; mipmaps blend neighbours into white cracks
      t.minFilter = THREE.LinearFilter;
    }
  });
  const box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3());
  scene.position.sub(box.getCenter(new THREE.Vector3()));
  const holder = new THREE.Group();
  holder.add(scene);
  holder.scale.setScalar(1 / Math.max(size.x, size.y, size.z));
  holder.rotation.y = Math.PI; // the engine writes the photo's side facing -z
  return holder;
}
