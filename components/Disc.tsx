import type { Person } from "@/lib/types";
import styles from "./Disc.module.css";

/** A person's own record. Two label colours tell people apart; it turns when its link or choice is active. */
export function Disc({ person, size }: { person: Person; size?: number }) {
  const [top, bottom] = person.label;
  const r = size ? 38 : 27; // small records need a bigger label to be told apart
  return (
    <svg className={styles.disc} data-small={size ? "" : undefined} viewBox="0 0 120 120" style={{ width: size ?? "100%" }} aria-hidden="true">
      <circle cx="60" cy="60" r="59.500" fill="#131010" stroke="#4a423e" />
      <g fill="none" stroke="#352e2b">{[55, 51, 47, 40, 36, 32].map((r) => <circle key={r} cx="60" cy="60" r={r} />)}</g>
      <path d="M60 60L26 11.500A59 59 0 0146 2.700zM60 60L94 108.500A59 59 0 0174 117.300z" fill="#fff" opacity=".13" />
      <g className={styles.label}>
        <circle cx="60" cy="60" r={r} fill={bottom} />
        <path d={`M${60 - r} 60a${r} ${r} 0 01${r * 2} 0z`} fill={top} />
      </g>
      <circle cx="60" cy="60" r="3" fill="#131010" />
    </svg>
  );
}
