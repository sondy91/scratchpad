import {
  ACESFilmicToneMapping, AnimationMixer, CanvasTexture, CircleGeometry,
  DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial,
  OrthographicCamera, Scene, Vector3, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const stage = document.querySelector<HTMLElement>('[data-stage]')!;
const status = stage.querySelector<HTMLElement>('[data-status]')!;
const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-clip]')];
const reset = document.querySelector<HTMLButtonElement>('[data-reset]')!;
const clipNames = ['Idle', 'Walk', 'Run'];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const target = new Vector3(0, 0.89, 0);
const view = new Vector3(0, 2.05, 6.2);

function contactShadow() {
  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = 96;
  const pen = stamp.getContext('2d')!;
  const fade = pen.createRadialGradient(48, 48, 8, 48, 48, 46);
  fade.addColorStop(0, 'rgba(42, 28, 76, .34)');
  fade.addColorStop(1, 'rgba(42, 28, 76, 0)');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 96, 96);

  const texture = new CanvasTexture(stamp);
  const shadow = new Mesh(new CircleGeometry(0.62, 24), new MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false, toneMapped: false,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.y = 0.73;
  return shadow;
}

async function start() {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.domElement.setAttribute('aria-label', 'Two animated 3D engineers');
  stage.append(renderer.domElement);

  const scene = new Scene();
  scene.add(new HemisphereLight(0xfff6f5, 0xa294cc, 2.1));
  const key = new DirectionalLight(0xfff2de, 2.5);
  key.position.set(-3, 6, 4);
  const edge = new DirectionalLight(0xcbb9ff, 1.4);
  edge.position.set(3, 3, -4);
  scene.add(key, edge);

  const camera = new OrthographicCamera(-2, 2, 1.32, -1.32, 0.01, 50);
  camera.position.copy(view);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(target);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minPolarAngle = 0.46;
  controls.maxPolarAngle = 1.52;
  controls.minZoom = 0.7;
  controls.maxZoom = 1.65;
  controls.update();
  controls.saveState();

  const stands = [new Group(), new Group()];
  scene.add(...stands);
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    const ratio = width / height;
    const halfHeight = Math.max(1.21, 2.03 / ratio);
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.left = -halfHeight * ratio;
    camera.right = halfHeight * ratio;
    camera.updateProjectionMatrix();
    stands[0].position.x = camera.left / 2;
    stands[1].position.x = camera.right / 2;
    renderer.setSize(width, height, false);
  };
  resize();
  new ResizeObserver(resize).observe(stage);

  const loader = new GLTFLoader();
  const characters = await Promise.all(['faceted', 'vinyl'].map(async (name, index) => {
    const gltf = await loader.loadAsync('/characters/' + name + '.glb');
    const stand = stands[index];
    const shadow = contactShadow();
    gltf.scene.rotation.y = 0.62;
    stand.add(shadow, gltf.scene);

    const mixer = new AnimationMixer(gltf.scene);
    const actions = new Map(gltf.animations.map(clip => [clip.name, mixer.clipAction(clip)]));
    for (const clip of clipNames) {
      if (!actions.has(clip)) throw new Error(name + ' is missing ' + clip);
    }
    return { mixer, actions };
  }));

  let selected = '';
  function play(name: string) {
    if (name === selected) return;
    for (const { mixer, actions } of characters) {
      const next = actions.get(name)!;
      mixer.stopAllAction();
      next.reset().play();
      mixer.update(0);
    }
    selected = name;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.clip === name));
  }

  for (const button of buttons) {
    button.disabled = false;
    button.addEventListener('click', () => play(button.dataset.clip!));
  }
  reset.disabled = false;
  reset.addEventListener('click', () => {
    controls.enableDamping = false;
    controls.update();
    controls.reset();
    controls.enableDamping = true;
  });
  play(reducedMotion.matches ? 'Idle' : 'Run');
  status.textContent = '';
  let last = performance.now();
  renderer.setAnimationLoop((time) => {
    const delta = Math.min(0.05, Math.max(0, (time - last) / 1000));
    last = time;
    if (selected !== 'Idle' || !reducedMotion.matches) {
      for (const { mixer } of characters) mixer.update(delta);
    }
    controls.update();
    renderer.render(scene, camera);
  });
}

start().catch((error: unknown) => {
  console.error(error);
  status.textContent = 'The 3D viewer could not load. You can still download both models below.';
});
