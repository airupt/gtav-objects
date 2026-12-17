import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export function createViewer(root) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  root.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9ecef);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8d8d8d, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(3, 5, 4);
  scene.add(sun);
  const grid = new THREE.GridHelper(1, 10, 0xb5bcc4, 0xcfd4da);
  scene.add(grid);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 5000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  let current = null;
  let token = 0;

  function resize() {
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(root);

  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
  });

  function dispose(obj) {
    obj.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) {
        m.map?.dispose();
        m.dispose();
      }
    });
  }

  return {
    async show(url) {
      const mine = ++token;
      const gltf = await loader.loadAsync(url);
      if (mine !== token) { dispose(gltf.scene); return false; }
      if (current) { scene.remove(current); dispose(current); }
      current = gltf.scene;
      current.traverse((o) => {
        if (o.isMesh && o.material.map) o.material.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
      });
      scene.add(current);
      const box = new THREE.Box3().setFromObject(current);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const radius = Math.max(size.length() / 2, 0.05);
      const span = Math.max(size.x, size.z, 0.1) * 1.6;
      const step = 10 ** Math.floor(Math.log10(span / 2));
      const cells = Math.max(2, Math.ceil(span / step));
      scene.remove(grid);
      grid.geometry.dispose();
      const next = new THREE.GridHelper(cells * step, cells, 0xb5bcc4, 0xcfd4da);
      grid.geometry = next.geometry;
      grid.position.set(center.x, box.min.y, center.z);
      scene.add(grid);
      resize();
      const vfov = THREE.MathUtils.degToRad(camera.fov);
      const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
      const dist = radius / Math.sin(Math.min(vfov, hfov) / 2) * 1.05;
      const dir = new THREE.Vector3(1, 0.65, 1.15).normalize();
      camera.position.copy(center).addScaledVector(dir, dist);
      camera.near = dist / 200;
      camera.far = dist * 20;
      camera.updateProjectionMatrix();
      controls.target.copy(center);
      controls.update();
      return true;
    },
  };
}
