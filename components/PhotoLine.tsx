"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type * as Three from "three";
import { calm, plasterTexture, runStage, woodTexture, type THREE } from "@/lib/stage";
import { ahead } from "@/lib/questions";
import type { Family, Question } from "@/lib/types";
import { Views } from "./Views";
import { useWeek } from "./Week";
import styles from "./PhotoLine.module.css";

const PRINT_W = 3.3, PRINT_H = 2.365, SPACING = 4.15;
const ropeY = (x: number) => 1.72 + 0.026 * x * x;
const TILT = [0.012, -0.016, 0.02, -0.01, 0.015, -0.02, 0.008];

/** A wooden clothes peg seen from the front, gripping at its lower end. Origin sits on the rope. */
function makeClip(three: THREE, wood: Three.Material, steel: Three.Material) {
  const clip = new three.Group();
  // Side profile of one half: thin tail, notch for the spring, thick jaw.
  const side = new three.Shape();
  side.moveTo(0, -0.27);
  side.lineTo(0.075, -0.27);
  side.quadraticCurveTo(0.105, -0.25, 0.105, -0.2);
  side.lineTo(0.105, 0.02);
  side.quadraticCurveTo(0.085, 0.05, 0.105, 0.08);
  side.lineTo(0.09, 0.34);
  side.quadraticCurveTo(0.088, 0.4, 0.05, 0.41);
  side.lineTo(0.03, 0.4);
  side.lineTo(0, 0.05);
  side.closePath();
  const half = new three.ExtrudeGeometry(side, { depth: 0.15, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3, curveSegments: 10 });
  half.translate(0, 0, -0.075);
  half.rotateY(-Math.PI / 2);
  const front = new three.Mesh(half, wood);
  const back = new three.Mesh(half, wood);
  back.rotation.y = Math.PI;
  front.position.z = 0.012;
  back.position.z = -0.012;
  clip.add(front, back);
  for (const [y, r] of [[0.028, 0.0105], [0.052, 0.0105], [0.076, 0.0105]]) {
    const wire = new three.Mesh(new three.CapsuleGeometry(r, 0.165, 4, 10), steel);
    wire.rotation.z = Math.PI / 2;
    wire.position.set(0, y, 0.115);
    clip.add(wire);
  }
  for (const x of [-0.088, 0.088]) {
    const coil = new three.Mesh(new three.TorusGeometry(0.052, 0.0115, 10, 24), steel);
    coil.rotation.y = Math.PI / 2;
    coil.position.set(x, 0.05, 0.05);
    clip.add(coil);
  }
  clip.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  return clip;
}

/** The picture on slightly aged paper with a thin border. `load` fetches it, once: they are large, and most hang out of sight. */
function printTexture(three: THREE, src: string, sharpness: number) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 1280, height: 918 });
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#e9dcc3";
  c.fillRect(0, 0, 1280, 918);
  const texture = new three.CanvasTexture(canvas);
  texture.colorSpace = three.SRGBColorSpace;
  texture.anisotropy = sharpness;
  const image = new Image();
  image.onload = () => { c.drawImage(image, 28, 28, 1224, 862); texture.needsUpdate = true; };
  return { texture, load: () => { if (!image.src) image.src = src; } };
}

export function PhotoLine({ family, asList }: { family: Family; asList: boolean }) {
  const { asked, unasked } = useWeek(family);
  const router = useRouter();
  const host = useRef<HTMLDivElement>(null);
  const move = useRef({ go: (_: number) => {}, open: (_: number) => {} });
  const [current, setCurrent] = useState(0);
  const [list, setList] = useState(asList);
  const [leaving, setLeaving] = useState(false);
  // The line runs in time: from this week, to the right what is to come, to the left what has been. A list starts with what can be opened.
  const soon = ahead(asked, unasked);
  const hung: (Question & { locked?: boolean })[] = list ? [...asked, ...soon] : [asked[0], ...soon, ...asked.slice(1).reverse()];
  // The same array while nothing changed, or every refresh of the page would hang the line again.
  const questions = useMemo(() => hung, [hung.map((q) => q.id + q.week).join()]);

  useEffect(() => {
    const el = host.current;
    if (list || !el) return;
    const still = calm();
    const n = questions.length;
    const loop = n >= 5; // enough prints that the wrap happens off screen
    const clamp = (v: number, slack = 0) => (loop ? v : Math.min(n - 1 + slack, Math.max(-slack, v)));
    const wrap = (v: number) => ((v % n) + n) % n;
    const offset = (i: number, from: number) => (loop ? wrap(i - from + n / 2) - n / 2 : i - from);

    let target = 0, pos = still ? 0 : -1.6, speed = 0, shown = 0;
    let opening = -1, zoom = 0;
    let drag: { x: number; from: number; moved: number; lastX: number; lastT: number; v: number } | null = null;
    let settle: ReturnType<typeof setTimeout>;
    let unitsPerPixel = 0.01;
    const pointer = { x: 0, y: 0, over: false };
    let pick = (_x: number, _y: number) => -1;

    move.current.go = (i) => { target = clamp(Math.round(target) + Math.round(offset(i, Math.round(target)))); };
    move.current.open = (i) => {
      if (opening >= 0) return;
      if (questions[i].locked) return move.current.go(i);
      const href = `/f/${family.id}/q/${questions[i].id}`;
      if (still) return router.push(href);
      move.current.go(i);
      opening = i;
      setLeaving(true);
      router.prefetch(href, { kind: "full" }); // loads while the picture comes closer
      setTimeout(() => router.push(href), 820);
    };

    const stop = runStage(el, (three, renderer) => {
      const scene = new three.Scene();
      const camera = new three.PerspectiveCamera(38, 1, 0.1, 60);
      camera.position.z = 10;

      scene.add(new three.HemisphereLight("#ffe2bd", "#1c0f0a", 0.95));
      const lamp = new three.SpotLight("#ffe8cc", 3.3, 0, 0.6, 1, 0);
      lamp.position.set(-2.2, 5.4, 9);
      lamp.target.position.set(0.1, 0.1, 0);
      lamp.castShadow = true;
      lamp.shadow.mapSize.set(2048, 2048);
      lamp.shadow.radius = 12;
      lamp.shadow.intensity = 0.72;
      lamp.shadow.bias = -0.0006;
      lamp.shadow.normalBias = 0.02;
      scene.add(lamp, lamp.target);

      const wall = new three.Mesh(new three.PlaneGeometry(46, 30), new three.MeshStandardMaterial({ map: plasterTexture(three, "#3a261c"), roughness: 0.96 }));
      wall.position.z = -0.95;
      wall.receiveShadow = true;
      scene.add(wall);

      // Rope: two-tone twist that slides along as the line moves.
      const twist = Object.assign(document.createElement("canvas"), { width: 64, height: 64 });
      const tc = twist.getContext("2d")!;
      tc.fillStyle = "#b9986a";
      tc.fillRect(0, 0, 64, 64);
      tc.lineWidth = 11;
      tc.strokeStyle = "#6d5233";
      for (let i = -64; i < 128; i += 32) { tc.beginPath(); tc.moveTo(i, 64); tc.lineTo(i + 64, 0); tc.stroke(); }
      const ropeMap = new three.CanvasTexture(twist);
      ropeMap.wrapS = ropeMap.wrapT = three.RepeatWrapping;
      ropeMap.repeat.set(170, 1);
      ropeMap.colorSpace = three.SRGBColorSpace;
      const path = new three.CatmullRomCurve3(Array.from({ length: 41 }, (_, i) => { const x = (i - 20) * 0.75; return new three.Vector3(x, ropeY(x), 0); }));
      const rope = new three.Mesh(new three.TubeGeometry(path, 220, 0.021, 8), new three.MeshStandardMaterial({ map: ropeMap, roughness: 0.9 }));
      rope.castShadow = true;
      scene.add(rope);

      const wood = new three.MeshStandardMaterial({ map: woodTexture(three, "#d3a56c", "#7a4a22", "#f2d3a0"), roughness: 0.62 });
      wood.map!.wrapS = wood.map!.wrapT = three.RepeatWrapping;
      wood.map!.rotation = Math.PI / 2;
      wood.map!.repeat.set(1, 1.6);
      const steel = new three.MeshStandardMaterial({ color: "#c9c4bb", metalness: 0.75, roughness: 0.35 });
      const clip = makeClip(three, wood, steel);

      const prints = questions.map((q, i) => {
        const group = new three.Group();
        const { texture, load } = printTexture(three, q.print, renderer.capabilities.getMaxAnisotropy());
        const geometry = new three.PlaneGeometry(PRINT_W, PRINT_H, 26, 20);
        geometry.translate(0, -PRINT_H / 2 - 0.13, 0);
        const paper = new three.Mesh(geometry, new three.MeshStandardMaterial({ color: q.locked ? "#75695f" : "#fff", map: texture, roughness: 0.78, side: three.DoubleSide }));
        paper.castShadow = paper.receiveShadow = true;
        paper.userData.index = i;
        group.add(paper, clip.clone());
        scene.add(group);
        return { group, paper, load, flat: Float32Array.from(geometry.attributes.position.array), swing: 0, swingV: 0, lag: 0, lagV: 0, lift: 0 };
      });

      // Dust drifting through the lamp light.
      const dust = new three.BufferGeometry();
      dust.setAttribute("position", new three.Float32BufferAttribute(Array.from({ length: 210 }, (_, i) => (Math.random() - 0.5) * [15, 9, 4][i % 3] + (i % 3 === 2 ? 2 : 0)), 3));
      const motes = new three.Points(dust, new three.PointsMaterial({ color: "#ffdfae", size: 0.022, transparent: true, opacity: 0.4, depthWrite: false }));
      if (!still) scene.add(motes);

      const ray = new three.Raycaster();
      pick = (x, y) => {
        ray.setFromCamera(new three.Vector2(x, y), camera);
        return (ray.intersectObjects(prints.map((p) => p.paper))[0]?.object.userData.index as number | undefined) ?? -1;
      };

      const spring = (dt: number, value: number, velocity: number, goal: number, stiffness: number, damping: number) => {
        const v = velocity + (stiffness * (goal - value) - damping * velocity) * dt;
        return [value + v * dt, v];
      };

      return {
        scene, camera,
        resize: (w, h) => {
          // The peg and its picture reach from 2.2 above the middle to 0.95 below. They hang between the heading and the tallest caption.
          const [head, captions] = [el.previousElementSibling as HTMLElement, el.nextElementSibling as HTMLElement];
          const top = head.offsetHeight, bottom = captions.offsetTop;
          const half = Math.max(3.45, 2.02 / (w / h), (1.575 * h) / Math.max(80, bottom - top));
          camera.fov = (2 * Math.atan(half / 10) * 180) / Math.PI;
          camera.setViewOffset(w, h, 0, Math.max(0, h / 2 + (0.95 * h) / (2 * half) - bottom), w, h);
          unitsPerPixel = (half * 2) / h / SPACING;
        },
        frame: (dt, time) => {
          const before = pos;
          pos = still ? target : pos + (target - pos) * (1 - Math.exp(-dt * (drag ? 16 : 5.2)));
          const v = dt ? (pos - before) / dt : 0;
          const push = v - speed;
          speed += push * Math.min(1, dt * 14);
          const nearest = wrap(Math.round(clamp(pos)));
          if (nearest !== shown) { shown = nearest; setCurrent(nearest); }
          ropeMap.offset.x = pos * SPACING * 5.6;
          zoom += ((opening >= 0 ? 1 : 0) - zoom) * (1 - Math.exp(-dt * 4.6));
          const hover = pointer.over && !drag && opening < 0 ? pick(pointer.x, pointer.y) : -1;
          el.style.cursor = drag ? "grabbing" : hover >= 0 ? "pointer" : "grab";

          prints.forEach((p, i) => {
            const x = offset(i, pos) * SPACING;
            p.group.visible = Math.abs(x) < 13;
            if (!p.group.visible) return;
            if (Math.abs(offset(i, target)) < 2.6) p.load();
            if (!still) {
              // Drag from the air: prints trail behind the clip, the paper's free edge trails further.
              [p.swing, p.swingV] = spring(dt, p.swing, p.swingV, Math.max(-0.34, Math.min(0.34, speed * 0.085)), 46, 5.4);
              [p.lag, p.lagV] = spring(dt, p.lag, p.lagV, p.swing + p.swingV * 0.09, 70, 9);
            }
            const mine = opening === i ? zoom : 0;
            p.lift += ((hover === i ? 1 : 0) - p.lift) * (1 - Math.exp(-dt * 8));
            const near = Math.max(0, 1 - Math.abs(x) / SPACING);
            p.group.position.set(x, ropeY(x) - mine * 0.65, near * 0.28 + p.lift * 0.16 + mine * 5.6);
            p.group.rotation.set(0, p.lift * pointer.x * 0.12 * (1 - mine), (TILT[i % TILT.length] + 0.026 * x * 0.5 + p.swing + (still ? 0 : Math.sin(time * 0.8 + i * 1.7) * 0.007)) * (1 - mine));

            const { array } = p.paper.geometry.attributes.position;
            const breeze = still ? 0 : 1;
            for (let k = 0; k < array.length; k += 3) {
              const u = p.flat[k] / PRINT_W, d = (-p.flat[k + 1] - 0.13) / PRINT_H;
              const grip = Math.min(1, Math.hypot(u * 2.2, d * 1.3));
              array[k] = p.flat[k] + p.lag * d * d * 0.34;
              array[k + 2] =
                (0.11 * u * u * 4 * (0.35 + d) + 0.05 * d * d) * (1 - mine * 0.8) +
                breeze * grip * d * (0.035 * Math.sin(time * 1.15 + i * 2 + u * 3.2) + 0.02 * Math.sin(time * 1.9 + i + d * 4)) +
                Math.abs(p.lag) * d * d * 0.8 + p.lag * u * d * 0.9;
            }
            p.paper.geometry.attributes.position.needsUpdate = true;
            p.paper.geometry.computeVertexNormals();
          });

          motes.rotation.y = Math.sin(time * 0.05) * 0.2;
          motes.position.y = Math.sin(time * 0.12) * 0.3;
          camera.position.x += (pointer.x * 0.16 - camera.position.x) * (1 - Math.exp(-dt * 2.4)) * (still ? 0 : 1);
          camera.position.y += (pointer.y * 0.08 - camera.position.y) * (1 - Math.exp(-dt * 2.4)) * (still ? 0 : 1);
          camera.lookAt(camera.position.x * 0.4, camera.position.y * 0.4, 0);
        },
      };
    }, () => setList(true));

    const at = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      pointer.x = ((e.clientX - box.left) / box.width) * 2 - 1;
      pointer.y = 1 - ((e.clientY - box.top) / box.height) * 2;
    };
    const down = (e: PointerEvent) => {
      if (opening >= 0 || e.button) return;
      at(e);
      el.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, from: target, moved: 0, lastX: e.clientX, lastT: e.timeStamp, v: 0 };
    };
    const moveTo = (e: PointerEvent) => {
      at(e);
      pointer.over = e.pointerType === "mouse";
      if (!drag) return;
      const dx = e.clientX - drag.x;
      drag.moved = Math.max(drag.moved, Math.abs(dx));
      const dt = e.timeStamp - drag.lastT;
      if (dt > 0) drag.v = drag.v * 0.6 + ((e.clientX - drag.lastX) / dt) * 0.4;
      drag.lastX = e.clientX;
      drag.lastT = e.timeStamp;
      target = clamp(drag.from - dx * unitsPerPixel, 0.35);
    };
    const up = () => {
      if (!drag) return;
      const { moved, v } = drag;
      drag = null;
      if (moved < 6) {
        const hit = pick(pointer.x, pointer.y);
        if (hit >= 0) return move.current.open(hit);
      }
      target = Math.round(clamp(target - v * unitsPerPixel * 260));
    };
    const cancel = () => { drag = null; target = Math.round(clamp(target)); };
    const leave = () => { pointer.over = false; pointer.x = pointer.y = 0; };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      target = clamp(target + (e.deltaMode ? d * 16 : d) * 0.0034, 0.2);
      clearTimeout(settle);
      settle = setTimeout(() => { target = Math.round(clamp(target)); }, 150);
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", moveTo);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", cancel);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      stop();
      clearTimeout(settle);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", moveTo);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", cancel);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("wheel", wheel);
    };
  }, [list, family.id, questions, router]);

  const step = (by: number) => move.current.go((current + by + questions.length) % questions.length);
  const count = (id: string) => {
    const n = family.stories.filter((s) => s.questionId === id).length;
    return n === 0 ? "No stories yet" : n === 1 ? "1 story" : `${n} stories`;
  };

  return (
    <main className={`${styles.page} ${leaving ? styles.leaving : ""}`} data-list={list || undefined}>
      <header className={styles.head}>
        <h1>The {family.name} family</h1>
        <Views familyId={family.id} at={list ? "list" : "line"} onPick={setList} />
      </header>

      {!list && <div className={styles.stage} ref={host} />}

      <ul className={list ? styles.list : styles.captions}>
        {questions.map((q, i) => {
          const shared = {
            onFocus: () => { if (!list) move.current.go(i); },
            onKeyDown: (e: KeyboardEvent<HTMLAnchorElement>) => {
              const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
              const next = by && e.currentTarget.closest("ul")!.querySelectorAll("a")[(i + by + questions.length) % questions.length];
              if (next) { e.preventDefault(); next.focus(); }
            },
            children: (
              <>
                {list && <img src={q.print} alt="" width={1200} height={860} loading="lazy" />}
                <span className={styles.week}>{q.week}</span>
                <span className={styles.title}>{q.title}</span>
                <span className={styles.count}>{q.locked ? <><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" /></svg> Locked</> : count(q.id)}</span>
              </>
            ),
          };
          return (
            <li key={q.id} data-on={i === current || undefined} data-locked={q.locked}>
              {q.locked
                ? <a role="link" aria-disabled="true" tabIndex={list ? -1 : 0} {...shared} />
                : <Link href={`/f/${family.id}/q/${q.id}`} onClick={(e) => { if (!list && !e.metaKey && !e.ctrlKey) { e.preventDefault(); move.current.open(i); } }} {...shared} />}
            </li>
          );
        })}
      </ul>

      {!list && (
        <div className={styles.pager}>
          <button type="button" aria-label="Previous picture" onClick={() => step(-1)}>←</button>
          <span aria-hidden="true">{String(current + 1).padStart(2, "0")}<i />{String(questions.length).padStart(2, "0")}</span>
          <button type="button" aria-label="Next picture" onClick={() => step(1)}>→</button>
        </div>
      )}
    </main>
  );
}
