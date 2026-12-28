import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, Group, Mesh, PerspectiveCamera, Points, Raycaster, Scene,
  ShaderMaterial, Sphere, SphereGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { mistFragment, mistVertex, surfaceFragment, surfaceVertex } from './shaders';

export type OrbMood = 'calm' | 'review' | 'blocked';

// Where the orb sits in its canvas. x and y run from -1 to 1; scale 1 = as tall as the canvas (or as wide, if narrower).
export interface OrbPose {
  x: number;
  y: number;
  scale: number;
  dim: number; // opacity, 0 = not drawn at all
  turn: number; // extra rotation in radians
}

export interface Orb {
  pose: OrbPose; // read every frame: animate it directly
  setMood: (mood: OrbMood) => void;
  resize: () => void;
  dispose: () => void;
}

export interface OrbOptions {
  quality: 'high' | 'low';
  still: boolean; // reduced motion: draw one frame, then only when something changes
  pose: OrbPose;
}

const MOODS: Record<OrbMood, { agitation: number; alarm: string; speed: number }> = {
  calm: { agitation: 0, alarm: '#e5566b', speed: 1 },
  review: { agitation: 0.55, alarm: '#f0b34a', speed: 1.5 },
  blocked: { agitation: 1, alarm: '#ff5a72', speed: 2.1 },
};

// Throws if WebGL is not available: the caller then keeps the still drawing.
export function createOrb(canvas: HTMLCanvasElement, options: OrbOptions): Orb {
  const high = options.quality === 'high';
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: high, powerPreference: 'high-performance' });
  let pixelRatio = Math.min(window.devicePixelRatio || 1, high ? 1.75 : 1.25);
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 30);
  camera.position.z = 7;

  const shared = {
    uTime: { value: 12 },
    uAgitation: { value: 0 },
    uAlarm: { value: new Color(MOODS.calm.alarm) },
    uPointer: { value: new Vector3(0, 0, 1) },
    uHover: { value: 0 },
    uDim: { value: options.pose.dim },
    uPixel: { value: pixelRatio },
    uDetail: { value: 1 },
  };

  const surfaceGeometry = new SphereGeometry(1, high ? 340 : 150, high ? 240 : 100);
  const surfaceMaterial = new ShaderMaterial({ uniforms: shared, vertexShader: surfaceVertex, fragmentShader: surfaceFragment, transparent: true });
  const mistGeometry = droplets(high ? 1500 : 500);
  const mistMaterial = new ShaderMaterial({
    uniforms: shared, vertexShader: mistVertex, fragmentShader: mistFragment, transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
  const body = new Group();
  body.add(new Mesh(surfaceGeometry, surfaceMaterial), new Points(mistGeometry, mistMaterial));
  scene.add(body);

  // ---------- pointer ----------
  const pointer = new Vector2(0, 0);
  const lean = new Vector2(0, 0); // the pointer with inertia
  let pointerInside = false;
  const raycaster = new Raycaster();
  const hull = new Sphere();
  const hit = new Vector3();
  const touch = new Vector3(0, 0, 1);

  const onPointerMove = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - box.left) / box.width) * 2 - 1, -(((e.clientY - box.top) / box.height) * 2 - 1));
    pointerInside = true;
  };
  const onPointerOut = () => {
    pointerInside = false;
  };

  // ---------- frame ----------
  const pose = { ...options.pose };
  let mood = MOODS.calm;
  const alarm = new Color(mood.alarm);
  let halfWidth = 1;
  let halfHeight = 1;

  const place = () => {
    const unit = Math.min(halfHeight, halfWidth);
    body.position.set(pose.x * halfWidth, pose.y * halfHeight, 0);
    body.scale.setScalar(Math.max(0.001, pose.scale * unit * 0.86));
    shared.uDim.value = pose.dim;
  };

  const step = (dt: number) => {
    const ease = (rate: number) => 1 - Math.exp(-dt * rate);
    shared.uTime.value += dt * (1 + (mood.speed - 1) * shared.uAgitation.value);
    shared.uAgitation.value += (mood.agitation - shared.uAgitation.value) * ease(2.6);
    shared.uAlarm.value.lerp(alarm, ease(4));

    lean.lerp(pointerInside ? pointer : lean.clone().multiplyScalar(0.98), ease(2.4));
    body.rotation.y = shared.uTime.value * 0.045 + lean.x * 0.55 + pose.turn;
    body.rotation.x = -lean.y * 0.32 + 0.12;
    body.rotation.z = -0.22 + lean.x * 0.05;
    place();
    body.updateMatrixWorld();

    let near = 0;
    if (pointerInside) {
      raycaster.setFromCamera(pointer, camera);
      hull.set(body.position, body.scale.x * 1.06);
      if (raycaster.ray.intersectSphere(hull, hit)) {
        touch.copy(body.worldToLocal(hit)).normalize();
        near = 1;
      }
    }
    shared.uHover.value += (near - shared.uHover.value) * ease(near ? 4 : 1.8);
    shared.uPointer.value.lerp(touch, ease(6)).normalize();
  };

  const draw = () => renderer.render(scene, camera);

  const resize = () => {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    shared.uDetail.value = Math.min(1, Math.max(0.5, Math.min(width, height) / 720));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    halfHeight = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
    halfWidth = halfHeight * camera.aspect;
    if (options.still) {
      step(0);
      draw();
    }
  };

  // Slow machine: draw fewer pixels rather than fewer frames
  let slow = 0;
  const adapt = (dt: number) => {
    slow = dt > 0.03 ? slow + 1 : Math.max(0, slow - 1);
    if (slow < 40 || pixelRatio <= 0.75) return;
    slow = 0;
    pixelRatio = Math.max(0.75, pixelRatio * 0.75);
    shared.uPixel.value = pixelRatio;
    renderer.setPixelRatio(pixelRatio);
  };

  let raf = 0;
  let last = 0;
  let visible = true;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = (now - last) / 1000;
    if (!high && dt < 0.03) return; // light version: about 30 frames a second
    last = now;
    if (!visible || document.hidden || dt > 0.5) return; // hidden, or just back from being hidden
    step(dt);
    if (pose.dim < 0.01) {
      renderer.clear();
      return;
    }
    adapt(high ? dt : dt / 2);
    draw();
  };

  resize();
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  });
  observer.observe(canvas);

  if (!options.still) {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerOut);
    raf = requestAnimationFrame(frame);
  }

  return {
    pose,
    setMood(next) {
      mood = MOODS[next];
      alarm.set(mood.alarm);
      if (options.still) {
        shared.uAgitation.value = mood.agitation;
        shared.uAlarm.value.copy(alarm);
        step(0);
        draw();
      }
    },
    resize,
    dispose() {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('pointerleave', onPointerOut);
      surfaceGeometry.dispose();
      surfaceMaterial.dispose();
      mistGeometry.dispose();
      mistMaterial.dispose();
      renderer.dispose();
    },
  };
}

// Points spread evenly over a sphere (golden-angle spiral), each with its own random seed
function droplets(count: number): BufferGeometry {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963;
    positions.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
    seeds[i] = Math.random();
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new BufferAttribute(seeds, 1));
  return geometry;
}
