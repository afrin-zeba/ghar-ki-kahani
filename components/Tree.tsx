"use client";

import Link from "next/link";
import { useEffect, useRef, type CSSProperties } from "react";
import { layoutTree, type Spot } from "@/lib/tree";
import type { Family } from "@/lib/types";
import { Disc } from "./Disc";
import styles from "./Tree.module.css";

const COLUMN = 156;
const ROW = 256;
const PIN_Y = 30;
const CARD_HEIGHT = 190;
const TILTS = [-2.2, 1.4, -1, 2.4, -1.7, 0.8];

const pinOf = (spot: Spot) => ({ x: (spot.x + 0.5) * COLUMN, y: spot.row * ROW + PIN_Y });

type Shown = Pick<Family, "id" | "people" | "relationships" | "stories">;

function threads({ relationships }: Shown, spots: Spot[]) {
  const spot = new Map(spots.map((s) => [s.id, s]));
  const couples = relationships.filter((r) => r.kind === "partner_of" && spot.has(r.from) && spot.has(r.to));
  const paths: { d: string; row: number }[] = [];
  const knots: { x: number; y: number; row: number }[] = [];

  // Partners standing side by side share a knot; their children hang from it.
  const knotFor = (a: string, b: string) => {
    const [p, q] = [pinOf(spot.get(a)!), pinOf(spot.get(b)!)];
    return { x: (p.x + q.x) / 2, y: p.y + 14 };
  };
  const sideBySide = (a: Spot, b: Spot) => a.row === b.row && Math.abs(Math.abs(a.x - b.x) - 1) < 0.01;

  for (const { from, to } of couples) {
    const [a, b] = [spot.get(from)!, spot.get(to)!];
    const [p, q] = [pinOf(a), pinOf(b)];
    const knot = knotFor(from, to);
    paths.push({ d: `M${p.x} ${p.y}Q${knot.x} ${knot.y * 2 - (p.y + q.y) / 2} ${q.x} ${q.y}`, row: a.row });
    if (sideBySide(a, b)) knots.push({ ...knot, row: a.row });
  }

  for (const child of spots) {
    const parents = relationships
      .filter((r) => r.kind === "parent_of" && r.to === child.id && spot.has(r.from))
      .map((r) => spot.get(r.from)!);
    const [a, b] = parents;
    const together =
      parents.length === 2 && sideBySide(a, b) &&
      couples.some((r) => [r.from, r.to].includes(a.id) && [r.from, r.to].includes(b.id));
    const starts = together
      ? [knotFor(a.id, b.id)]
      : parents.map((p) => ({ x: pinOf(p).x, y: pinOf(p).y + CARD_HEIGHT - 20 }));
    const end = pinOf(child);
    for (const start of starts) {
      const drop = end.y - 62;
      paths.push({ d: `M${start.x} ${start.y}L${start.x} ${drop}C${start.x} ${drop + 44} ${end.x} ${drop + 10} ${end.x} ${end.y}`, row: child.row });
    }
  }
  return { paths, knots };
}

/** `still`: only to look at. Nothing opens, and nothing is said about stories. */
export function Tree({ family, still }: { family: Shown; still?: boolean }) {
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current!;
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);

  const spots = layoutTree(family.people.map((p) => p.id), family.relationships);
  const { paths, knots } = threads(family, spots);
  const width = (Math.max(...spots.map((s) => s.x)) + 1) * COLUMN;
  const height = (Math.max(...spots.map((s) => s.row)) + 1) * ROW;

  return (
    <div className={styles.scroller} ref={scroller} {...(still && { tabIndex: 0, role: "region", "aria-label": "The family tree" })}>
      <div className={styles.tree} style={{ width, height }}>
        <svg className={styles.threads} width={width} height={height} aria-hidden="true">
          {paths.map(({ d, row }) => (
            <path key={d} d={d} pathLength={1} style={{ animationDelay: `${row * 0.35}s` }} />
          ))}
          {knots.map(({ x, y, row }) => (
            <circle key={`${x},${y}`} cx={x} cy={y} r={3.5} style={{ animationDelay: `${row * 0.35 + 0.5}s` }} />
          ))}
        </svg>
        <ul className={styles.people}>
          {spots.map((spot, i) => {
            const person = family.people.find((p) => p.id === spot.id)!;
            const stories = family.stories.filter((s) => s.speakerId === person.id);
            const fresh = stories.filter((s) => s.isNew).length;
            const pin = pinOf(spot);
            const card = {
              className: styles.card,
              style: { "--tilt": `${TILTS[i % TILTS.length]}deg`, "--phase": `${-i * 1.3}s` } as CSSProperties,
              children: (
                <>
                  <i className={styles.clip} />
                  <span className={styles.sleeve} style={{ background: `color-mix(in oklab, ${person.label[0]} 42%, #dccba6)` }}><Disc person={person} /></span>
                  <span className={styles.name}>{person.familyName}</span>
                  {!still && (
                    <span className={styles.count}>
                      {stories.length === 0 ? "No stories yet" : stories.length === 1 ? "1 story" : `${stories.length} stories`}
                    </span>
                  )}
                  {fresh > 0 && <span className={styles.badge}>{fresh} new</span>}
                </>
              ),
            };
            return (
              <li key={person.id} className={styles.spot} style={{ left: pin.x, top: pin.y }}>
                {still ? <span {...card} /> : <Link href={`/f/${family.id}/person/${person.id}`} {...card} />}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
