import type { Relationship } from "./types.ts";

export type Spot = { id: string; x: number; row: number };

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/**
 * Places people in generation rows. `x` is in card widths, starting at 0.
 * People with no relationships go in a last row of their own.
 */
export function layoutTree(ids: string[], relationships: Relationship[]): Spot[] {
  const ties = relationships.filter((r) => ids.includes(r.from) && ids.includes(r.to));
  const related = (id: string, kind: "parents" | "children" | "partners") =>
    ties.flatMap((r) => {
      if (kind === "parents") return r.kind === "parent_of" && r.to === id ? [r.from] : [];
      if (kind === "children") return r.kind === "parent_of" && r.from === id ? [r.to] : [];
      if (r.kind !== "partner_of") return [];
      return r.from === id ? [r.to] : r.to === id ? [r.from] : [];
    });

  // Walk out from each unvisited person: parents one row up, children one down.
  const rowOf = new Map<string, number>();
  const loose: string[] = [];
  for (const start of ids) {
    if (rowOf.has(start) || loose.includes(start)) continue;
    if (!ties.some((r) => r.from === start || r.to === start)) {
      loose.push(start);
      continue;
    }
    const group = [start];
    rowOf.set(start, 0);
    for (const id of group) {
      for (const [kind, step] of [["parents", -1], ["partners", 0], ["children", 1]] as const) {
        for (const next of related(id, kind)) {
          if (rowOf.has(next)) continue;
          rowOf.set(next, rowOf.get(id)! + step);
          group.push(next);
        }
      }
    }
    const top = Math.min(...group.map((id) => rowOf.get(id)!));
    for (const id of group) rowOf.set(id, rowOf.get(id)! - top);
  }
  const looseRow = Math.max(-1, ...rowOf.values()) + 1;
  for (const id of loose) rowOf.set(id, looseRow);

  // Each row is a list of units: a person plus their partners, kept side by side.
  const rows = Array.from({ length: Math.max(-1, ...rowOf.values()) + 1 }, (_, row) => {
    const units: string[][] = [];
    for (const id of ids) {
      if (rowOf.get(id) !== row || units.some((u) => u.includes(id))) continue;
      const unit = [id];
      for (const member of unit) {
        for (const p of related(member, "partners")) {
          if (rowOf.get(p) === row && !unit.includes(p)) unit.push(p);
        }
      }
      units.push(unit);
    }
    return units;
  });

  const x = new Map<string, number>();
  for (const units of rows) units.flat().forEach((id, i, all) => x.set(id, i - (all.length - 1) / 2));

  // Sweep down then up, pulling each unit towards its parents, then its children.
  for (const kind of ["parents", "children", "parents", "children", "parents"] as const) {
    for (const units of kind === "parents" ? rows : [...rows].reverse()) {
      const wanted = units
        .map((unit) => {
          const pull = unit.flatMap((id) => related(id, kind)).map((id) => x.get(id)!);
          return { unit, centre: mean(pull.length ? pull : unit.map((id) => x.get(id)!)) };
        })
        .sort((a, b) => a.centre - b.centre);
      let free = -Infinity;
      const shifts = wanted.map(({ unit, centre }) => {
        const left = Math.max(free, centre - (unit.length - 1) / 2);
        unit.forEach((id, i) => x.set(id, left + i));
        free = left + unit.length;
        return centre - (left + (unit.length - 1) / 2);
      });
      for (const { unit } of wanted) for (const id of unit) x.set(id, x.get(id)! + mean(shifts));
    }
  }

  const left = Math.min(...x.values());
  return ids
    .map((id) => ({ id, x: x.get(id)! - left, row: rowOf.get(id)! }))
    .sort((a, b) => a.row - b.row || a.x - b.x);
}
