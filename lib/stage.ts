import type * as Three from "three";

export type THREE = typeof Three;
export type Stage = {
  scene: Three.Scene;
  camera: Three.PerspectiveCamera;
  frame: (dt: number, time: number) => void;
  resize?: (width: number, height: number) => void;
};

/** Runs a 3D scene inside `host`. Resolves to false when the device cannot show it. */
export function runStage(host: HTMLElement, build: (three: THREE, renderer: Three.WebGLRenderer) => Stage, onFail: () => void) {
  let stop = () => {};
  let cancelled = false;

  import("three").then((three) => {
    if (cancelled) return;
    const renderer = new three.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = three.PCFShadowMap;
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.prepend(renderer.domElement);

    const stage = build(three, renderer);
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = host;
      if (!w || !h) return;
      renderer.setSize(w, h);
      stage.camera.aspect = w / h;
      stage.resize?.(w, h);
      stage.camera.updateProjectionMatrix();
    };
    const watcher = new ResizeObserver(resize);
    watcher.observe(host);
    resize();

    let last = performance.now();
    renderer.setAnimationLoop((now) => {
      const dt = Math.min((now - last) / 1000, 1 / 20);
      last = now;
      stage.frame(dt, now / 1000);
      renderer.render(stage.scene, stage.camera);
    });

    stop = () => {
      renderer.setAnimationLoop(null);
      watcher.disconnect();
      stage.scene.traverse((o) => {
        const mesh = o as Three.Mesh;
        mesh.geometry?.dispose();
        for (const m of [mesh.material].flat()) {
          if (!m) continue;
          for (const v of Object.values(m)) if (v instanceof three.Texture) v.dispose();
          m.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }).catch((error) => { console.warn("3D view unavailable", error); if (!cancelled) onFail(); });

  return () => { cancelled = true; stop(); };
}

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Long streaky grain on a canvas, for clips and the turntable. */
export function woodTexture(three: THREE, base: string, dark: string, light: string, width = 256, height = 1024) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const c = canvas.getContext("2d")!;
  c.fillStyle = base;
  c.fillRect(0, 0, width, height);
  for (let i = 0; i < width * 2.2; i++) {
    const x = Math.random() * width, sway = Math.random() * 9 - 4.5;
    c.strokeStyle = Math.random() > 0.42 ? dark : light;
    c.globalAlpha = Math.random() * 0.2;
    c.lineWidth = Math.random() * 2.2 + 0.3;
    c.beginPath();
    c.moveTo(x, 0);
    c.bezierCurveTo(x + sway, height * 0.3, x - sway, height * 0.7, x + sway * 0.6, height);
    c.stroke();
  }
  const texture = new three.CanvasTexture(canvas);
  texture.colorSpace = three.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Soft mottled plaster for walls and table tops. */
export function plasterTexture(three: THREE, base: string) {
  const size = 1024;
  const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
  const c = canvas.getContext("2d")!;
  c.fillStyle = base;
  c.fillRect(0, 0, size, size);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size, y = Math.random() * size, r = 40 + Math.random() * 170;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const tone = Math.random() > 0.5 ? "255,220,180" : "0,0,0";
    g.addColorStop(0, `rgba(${tone},.03)`);
    g.addColorStop(1, `rgba(${tone},0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const pixels = c.getImageData(0, 0, size, size);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 9;
    pixels.data[i] += n; pixels.data[i + 1] += n; pixels.data[i + 2] += n;
  }
  c.putImageData(pixels, 0, 0);
  const texture = new three.CanvasTexture(canvas);
  texture.colorSpace = three.SRGBColorSpace;
  return texture;
}
