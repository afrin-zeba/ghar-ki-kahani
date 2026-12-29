"use client";

import { useEffect, useRef, useState } from "react";
import type * as Three from "three";
import { calm, plasterTexture, runStage, woodTexture, type THREE } from "@/lib/stage";
import type { Family, Question, Story } from "@/lib/types";
import { Overlay } from "./Overlay";
import { StoryLink } from "./StoryLink";
import styles from "./RecordPlayer.module.css";

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const span = (t: number, from: number, to: number) => ease(Math.min(1, Math.max(0, (t - from) / (to - from))));

/** Grooves with track gaps, used for both colour and roughness. */
function vinylMaps(three: THREE) {
  const size = 1024, mid = size / 2;
  const make = (base: string, line: (r: number) => string) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
    const c = canvas.getContext("2d")!;
    c.fillStyle = base;
    c.fillRect(0, 0, size, size);
    c.lineWidth = 1;
    for (let r = 178; r < mid - 8; r += 1.6) {
      c.strokeStyle = line(r);
      c.beginPath();
      c.arc(mid, mid, r, 0, Math.PI * 2);
      c.stroke();
    }
    const t = new three.CanvasTexture(canvas);
    t.anisotropy = 16;
    return t;
  };
  const gap = (r: number) => [250, 322, 402, 470].some((g) => Math.abs(r - g) < 3.4);
  const color = make("#0b0a0a", (r) => (gap(r) ? "#050505" : `rgb(${14 + Math.random() * 16},${13 + Math.random() * 14},${13 + Math.random() * 13})`));
  color.colorSpace = three.SRGBColorSpace;
  return { color, rough: make("#6a6a6a", (r) => { const v = gap(r) ? 40 : 90 + Math.random() * 90; return `rgb(${v},${v},${v})`; }) };
}

function picture(three: THREE, src: string, paint: (c: CanvasRenderingContext2D, image: HTMLImageElement) => void, width: number, height: number) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const texture = new three.CanvasTexture(canvas);
  texture.colorSpace = three.SRGBColorSpace;
  texture.anisotropy = 16;
  const image = new Image();
  image.onload = async () => { await document.fonts.ready; paint(canvas.getContext("2d")!, image); texture.needsUpdate = true; };
  image.src = src;
  return texture;
}

type Props = { family: Family; question: Question; story: Story; start: number; auto: boolean; onClose: () => void; readHref: string };

export function RecordPlayer({ start, auto, onClose, readHref, ...now }: Props) {
  // As it was when opened: a refresh behind it, when another story is ready, must not restart the record.
  const [{ family, question, story }] = useState(now);
  const host = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const lines = useRef<HTMLOListElement>(null);
  const press = useRef(() => {});
  const [placed, setPlaced] = useState(false);
  const [landed, setLanded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [english, setEnglish] = useState(false);
  const [flat, setFlat] = useState(false);
  const teller = family.people.find((p) => p.id === story.speakerId)!;

  // Word on screen only needs a few updates a second; the needle reads the audio directly.
  const landing = placed && !landed;
  const active = landed ? story.segments.findLastIndex((s) => time >= s.start - 0.15) : -1;

  useEffect(() => {
    const box = lines.current, line = box?.children[active] as HTMLElement | undefined;
    if (box && line) box.scrollTo({ top: line.offsetTop - box.clientHeight / 2 + line.clientHeight / 2, behavior: calm() ? "auto" : "smooth" });
  }, [active, english]);

  useEffect(() => {
    const el = host.current!;
    const sound = audio.current!;
    const still = calm();
    const from = story.segments[start]?.start ?? 0;
    let progress = 0; // 0 disc in its sleeve, 1 needle down
    let going = false, begun = false;
    let hit = (_x: number, _y: number) => false;

    const begin = () => {
      begun = true;
      setLanded(true);
      sound.currentTime = from;
      sound.play().catch(() => {});
    };
    press.current = () => {
      if (!going) {
        going = true;
        setPlaced(true);
        // Unlock sound inside the tap, so it may start later when the needle lands.
        sound.muted = true;
        sound.play().then(() => { if (!begun) sound.pause(); sound.muted = false; }).catch(() => { sound.muted = false; });
        if (still || el.dataset.flat) { progress = 1; sound.muted = false; begin(); }
      } else if (begun) {
        if (sound.paused) sound.play().catch(() => {});
        else sound.pause();
      }
    };

    const stop = runStage(el, (three, renderer) => {
      const scene = new three.Scene();
      const camera = new three.PerspectiveCamera(32, 1, 0.1, 80);
      renderer.toneMapping = three.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;

      // A few soft panels to reflect in the vinyl and metal.
      const studio = new three.Scene();
      studio.background = new three.Color("#120b08");
      const panel = (color: string, power: number, x: number, y: number, z: number, w: number, h: number) => {
        const m = new three.Mesh(new three.PlaneGeometry(w, h), new three.MeshBasicMaterial({ color: new three.Color(color).multiplyScalar(power), side: three.DoubleSide }));
        m.position.set(x, y, z);
        m.lookAt(0, 0, 0);
        studio.add(m);
      };
      panel("#ffd9a8", 9, -6, 6, -3, 3, 7);
      panel("#ffe9d0", 5, 7, 5, 2, 2, 8);
      panel("#ffb070", 3, 0, 3, -9, 12, 2);
      const pmrem = new three.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(studio, 0.03).texture;
      pmrem.dispose();

      scene.add(new three.HemisphereLight("#ffdfba", "#20110a", 0.5));
      const lamp = new three.SpotLight("#ffe0b8", 4.2, 0, 0.55, 1, 0);
      lamp.position.set(-5.5, 10, 4.5);
      lamp.castShadow = true;
      lamp.shadow.mapSize.set(2048, 2048);
      lamp.shadow.radius = 9;
      lamp.shadow.bias = -0.0004;
      lamp.shadow.normalBias = 0.02;
      scene.add(lamp, lamp.target);

      const add = <T extends Three.Mesh>(mesh: T, parent: Three.Object3D = scene) => { mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh; };
      const table = add(new three.Mesh(new three.PlaneGeometry(60, 60), new three.MeshStandardMaterial({ map: plasterTexture(three, "#24140d"), roughness: 0.86, envMapIntensity: 0.25 })));
      table.rotation.x = -Math.PI / 2;

      /* ---- the player ---- */
      const deck = new three.Group();
      deck.position.set(1.75, 0, 0);
      scene.add(deck);
      const rounded = (w: number, d: number, h: number, r: number, bevel: number) => {
        const s = new three.Shape();
        const x = w / 2 - bevel, y = d / 2 - bevel;
        s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
        s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
        const g = new three.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 12 });
        g.rotateX(-Math.PI / 2);
        g.translate(0, bevel, 0);
        return g;
      };
      const walnutMap = woodTexture(three, "#6b3d22", "#2a1409", "#a4683c", 1024, 1024);
      walnutMap.wrapS = walnutMap.wrapT = three.RepeatWrapping;
      walnutMap.rotation = Math.PI / 2;
      walnutMap.repeat.set(0.24, 0.24);
      const walnut = new three.MeshPhysicalMaterial({ map: walnutMap, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.28 });
      const brass = new three.MeshStandardMaterial({ color: "#d8b069", metalness: 1, roughness: 0.24 });
      const steel = new three.MeshStandardMaterial({ color: "#d9d6d0", metalness: 1, roughness: 0.2 });
      const black = new three.MeshStandardMaterial({ color: "#141110", roughness: 0.55 });
      add(new three.Mesh(rounded(5.3, 4.3, 0.62, 0.2, 0.05), walnut), deck).position.y = 0.12;
      const plate = add(new three.Mesh(rounded(5, 4, 0.05, 0.14, 0.015), new three.MeshStandardMaterial({ color: "#1d1815", roughness: 0.45, metalness: 0.35 })), deck);
      plate.position.y = 0.735;
      for (const [x, z] of [[-2.3, -1.8], [2.3, -1.8], [-2.3, 1.8], [2.3, 1.8]]) add(new three.Mesh(new three.CylinderGeometry(0.2, 0.17, 0.14, 24), black), deck).position.set(x, 0.07, z);

      const spin = new three.Group();
      spin.position.set(-0.55, 0.79, 0);
      deck.add(spin);
      add(new three.Mesh(new three.CylinderGeometry(1.8, 1.83, 0.12, 96), steel), spin).position.y = 0.06;
      add(new three.Mesh(new three.CylinderGeometry(1.74, 1.74, 0.03, 96), new three.MeshStandardMaterial({ color: "#241b17", roughness: 0.98 })), spin).position.y = 0.13;
      add(new three.Mesh(new three.CylinderGeometry(0.03, 0.036, 0.16, 16), steel), spin).position.y = 0.2;

      /* ---- the disc ---- */
      const maps = vinylMaps(three);
      const disc = new three.Group();
      scene.add(disc);
      const vinylSide = new three.MeshPhysicalMaterial({ color: "#0c0b0b", roughness: 0.3, clearcoat: 0.6 });
      const vinylTop = new three.MeshPhysicalMaterial({ map: maps.color, roughnessMap: maps.rough, bumpMap: maps.rough, bumpScale: 0.25, roughness: 0.72, metalness: 0.15, clearcoat: 0.5, clearcoatRoughness: 0.22 });
      add(new three.Mesh(new three.CylinderGeometry(1.66, 1.66, 0.034, 128), [vinylSide, vinylTop, vinylTop]), disc);
      // The same label as the teller's record on the family tree.
      const labelMap = picture(three, question.print, (c) => {
        c.fillStyle = teller.label[1]; c.fillRect(0, 0, 512, 512);
        c.fillStyle = teller.label[0]; c.fillRect(0, 0, 512, 256);
        c.fillStyle = "#2a1810"; c.textAlign = "center";
        c.font = `84px ${getComputedStyle(document.body).getPropertyValue("--font-allura")}`;
        c.fillText(teller.familyName, 256, 372, 400);
        c.font = "30px serif";
        c.fillText(story.language, 256, 424);
      }, 512, 512);
      const label = add(new three.Mesh(new three.CircleGeometry(0.56, 64), new three.MeshStandardMaterial({ map: labelMap, roughness: 0.7 })), disc);
      label.rotation.x = -Math.PI / 2;
      label.position.y = 0.0185;
      const hole = new three.Mesh(new three.CircleGeometry(0.034, 24), new three.MeshBasicMaterial({ color: "#1a1210" }));
      hole.rotation.x = -Math.PI / 2;
      hole.position.y = 0.0195;
      disc.add(hole);

      /* ---- the sleeve ---- */
      const sleeve = new three.Group();
      scene.add(sleeve);
      const cover = picture(three, question.print, (c, image) => {
        c.drawImage(image, -212, 0, 1448, 1024);
        const g = c.createLinearGradient(0, 560, 0, 1024);
        g.addColorStop(0, "rgba(18,9,5,0)"); g.addColorStop(1, "rgba(18,9,5,.9)");
        c.fillStyle = g; c.fillRect(0, 560, 1024, 464);
        c.fillStyle = "#f6e6c4"; c.textAlign = "center";
        const face = getComputedStyle(document.body).getPropertyValue("--font-allura");
        let size = 132;
        do { c.font = `${size}px ${face}`; size -= 4; } while (c.measureText(question.title).width > 900);
        c.fillText(question.title, 512, 940);
      }, 1024, 1024);
      const card = new three.MeshStandardMaterial({ color: "#d8c5a0", roughness: 0.9 });
      const front = new three.MeshStandardMaterial({ map: cover, roughness: 0.66 });
      add(new three.Mesh(new three.BoxGeometry(3.5, 0.02, 3.5), [card, card, front, card, card, card]), sleeve).position.y = 0.075;
      add(new three.Mesh(new three.BoxGeometry(3.5, 0.02, 3.5), card), sleeve).position.y = 0.01;

      /* ---- the arm ---- */
      const arm = new three.Group();
      arm.position.set(1.95, 0.79, -1.35);
      deck.add(arm);
      add(new three.Mesh(new three.CylinderGeometry(0.3, 0.33, 0.1, 48), steel), arm).position.y = 0.05;
      add(new three.Mesh(new three.CylinderGeometry(0.11, 0.13, 0.38, 32), brass), arm).position.y = 0.25;
      const swing = new three.Group();
      swing.position.y = 0.43;
      arm.add(swing);
      const lift = new three.Group();
      swing.add(lift);
      const tube = new three.CatmullRomCurve3([[0, 0, -0.55], [0, 0, 0], [0.02, 0, 1.1], [0, 0, 1.75], [-0.16, -0.05, 2.15]].map(([x, y, z]) => new three.Vector3(x, y, z)));
      add(new three.Mesh(new three.TubeGeometry(tube, 80, 0.033, 16), steel), lift);
      const weight = add(new three.Mesh(new three.CylinderGeometry(0.15, 0.15, 0.3, 40), brass), lift);
      weight.rotation.x = Math.PI / 2;
      weight.position.z = -0.52;
      const shell = add(new three.Mesh(new three.BoxGeometry(0.17, 0.07, 0.36), black), lift);
      shell.position.set(-0.24, -0.08, 2.28);
      shell.rotation.y = -0.4;
      add(new three.Mesh(new three.ConeGeometry(0.022, 0.12, 12), brass), lift).position.set(-0.29, -0.17, 2.39);
      add(new three.Mesh(new three.CylinderGeometry(0.17, 0.18, 0.09, 40), brass), deck).position.set(2.0, 0.83, 1.5);
      const light = new three.Mesh(new three.SphereGeometry(0.035, 16, 16), new three.MeshBasicMaterial({ color: "#5a2a18" }));
      light.position.set(1.55, 0.81, 1.62);
      deck.add(light);

      const ray = new three.Raycaster();
      hit = (x, y) => { ray.setFromCamera(new three.Vector2(x, y), camera); return ray.intersectObjects([disc, sleeve, spin], true).length > 0; };

      const home = new three.Vector3(), over = new three.Vector3(), seat = new three.Vector3(1.75 - 0.55, 0.79 + 0.165, 0);
      const look = new three.Vector3();
      let narrow = false, rate = 0, armed = 0, pull = 0;
      let turned = 0;

      return {
        scene, camera,
        resize: (w, h) => {
          narrow = w / h < 0.95;
          sleeve.position.set(narrow ? 0.55 : -3.35, 0, narrow ? 4.15 : 0.35);
          sleeve.rotation.y = narrow ? 0.05 : 0.1;
          home.copy(sleeve.position).add(new three.Vector3(narrow ? 1.0 : 1.0, 0.043, 0));
          deck.position.x = narrow ? 0.9 : 1.75;
          seat.x = deck.position.x - 0.55;
          look.set(narrow ? 0.85 : -0.15, 0, narrow ? 1.75 : 0.1);
          const reach = narrow ? Math.max(6.4 / (w / h), 10.4) : Math.max(11.4 / (w / h), 6.3);
          const far = reach / 2 / Math.tan((camera.fov * Math.PI) / 360);
          camera.position.set(look.x, far * 0.83, look.z + far * 0.56);
          camera.lookAt(look);
        },
        frame: (dt, now) => {
          if (going && progress < 1) {
            progress = Math.min(1, progress + dt / 3.7);
            if (progress === 1 && !begun) begin();
          }
          // Out of the sleeve, up and across, then down onto the spindle.
          const slide = span(progress, 0, 0.24), carry = span(progress, 0.2, 0.55), drop = span(progress, 0.52, 0.7);
          pull += ((el.dataset.hover && !going ? 1 : 0) - pull) * (1 - Math.exp(-dt * 7));
          over.copy(home);
          over.x += slide * 2.35 + pull * 0.22;
          over.lerp(seat, carry);
          over.y = home.y + (seat.y - home.y) * drop + Math.sin(Math.PI * Math.min(1, slide * 0.32 + carry * 0.42)) * 1.75 * (1 - drop) * (going ? 1 : 0);
          disc.position.copy(over);
          disc.rotation.z = Math.sin(Math.PI * carry) * -0.24;
          disc.rotation.x = Math.sin(Math.PI * carry) * 0.12;

          const live = begun && !sound.paused && !sound.ended;
          rate += (((progress > 0.66 && progress < 1) || live ? 3.49 : 0) - rate) * (1 - Math.exp(-dt * 2.1));
          if (!still) turned -= rate * dt;
          spin.rotation.y = turned;
          disc.rotation.y = progress > 0.69 ? turned : 0;

          const part = begun && sound.duration ? sound.currentTime / sound.duration : 0;
          const toDisc = span(progress, 0.7, 0.92);
          armed += ((live || (progress > 0.93 && progress < 1) ? 1 : 0) - armed) * (1 - Math.exp(-dt * 6));
          swing.rotation.y = 0.05 - toDisc * (0.4 + part * 0.33);
          lift.rotation.x = -0.085 * (1 - armed) + 0.034 * armed + (live && !still ? Math.sin(now * 3.49) * 0.0016 : 0);
          (light.material as Three.MeshBasicMaterial).color.set(rate > 0.4 ? "#ffb14d" : "#5a2a18");
        },
      };
    }, () => { el.dataset.flat = "1"; setFlat(true); if (going && !begun) begin(); });
    if (auto) press.current();

    const point = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      return hit(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2);
    };
    const over = (e: PointerEvent) => { const on = point(e); el.style.cursor = on ? "pointer" : ""; if (on) el.dataset.hover = "1"; else delete el.dataset.hover; };
    const click = (e: PointerEvent) => { if (point(e)) press.current(); };
    el.addEventListener("pointermove", over);
    el.addEventListener("click", click as EventListener);
    return () => {
      stop();
      sound.pause();
      el.removeEventListener("pointermove", over);
      el.removeEventListener("click", click as EventListener);
    };
  }, [question, story, start, auto, teller]);

  const jump = (to: number) => {
    if (!landed) { if (!placed) press.current(); return; }
    audio.current!.currentTime = to;
    audio.current!.play().catch(() => {});
  };

  return (
    <Overlay label={`${story.title}, original recording`} onClose={onClose}>
      <div className={styles.layout}>
        <div className={styles.stage} ref={host} />
        <section className={styles.words}>
          <p className="muted">{teller.familyName}, in {story.language}</p>
          <h2>{story.title}</h2>
          <ol ref={lines} className={styles.lines}>
            {story.segments.map((s, i) => (
              <li key={i} data-on={i === active || undefined}>
                <button type="button" onClick={() => jump(s.start)} aria-current={i === active || undefined}>
                  <span lang={story.lang ?? (story.language === "Hindi" ? "hi" : "en")}>{s.by && <b>{s.by}: </b>}{s.text}</span>
                  {english && story.language !== "English" && <small>{s.textEn}</small>}
                </button>
              </li>
            ))}
          </ol>
          <div className={styles.controls}>
            <button type="button" className="btn" aria-disabled={landing} onClick={() => press.current()}>{!placed ? "Put the record on" : landing ? "Lowering the needle" : playing ? "Pause" : "Play"}</button>
            {story.language !== "English" && <button type="button" className="btn quiet" aria-pressed={english} onClick={() => setEnglish(!english)}>{english ? "Hide English" : "Show English"}</button>}
            <StoryLink className="btn quiet" href={readHref} replace>Open the scrapbook</StoryLink>
          </div>
          <div className={styles.bar} aria-hidden="true"><i style={{ scale: `${story.durationSeconds ? Math.min(1, time / story.durationSeconds) : 0} 1` }} /></div>
          {flat && <p className="muted">The record player cannot be shown on this device. The recording still plays.</p>}
        </section>
      </div>
      <audio ref={audio} src={story.audio} preload="auto" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} />
    </Overlay>
  );
}
