import type { Item } from "./document";
import type { Cluster } from "./flow";

const KEPT = 2;

interface Row {
  tag: number;
  top: number;
  bottom: number;
  items: Item[];
  text: boolean;
  rail: boolean;
}

function rows(items: Item[]): Row[] {
  const found: Row[] = [];
  for (const item of items) {
    if (item.kind !== "text") continue;
    const tag = Math.round(item.y * 10) / 10;
    const row = found.find((candidate) => candidate.tag === tag);
    if (row) {
      row.items.push(item);
      row.bottom = Math.max(row.bottom, item.y + item.height);
    } else {
      found.push({ tag, top: item.y, bottom: item.y + item.height, items: [item], text: true, rail: false });
    }
  }
  for (const item of items) {
    if (item.kind === "text") continue;
    const within = found.find((row) => row.text && item.y >= row.top - 0.5 && item.y + item.height <= row.bottom + 0.5);
    if (within) within.items.push(item);
    else found.push({ tag: item.y, top: item.y, bottom: item.y + item.height, items: [item], text: false, rail: false });
  }
  found.sort((a, b) => a.top - b.top || Number(b.text) - Number(a.text));
  for (const row of found) row.rail = !row.text && found.some((later) => later.text && later.top > row.top && later.top < row.bottom - 0.5);
  return found;
}

function through(cluster: Cluster, count: number): number {
  if (count <= 0) return 0;
  const lines = rows(cluster.items).filter((row) => !row.rail);
  return lines.length > count ? lines[count - 1].bottom : cluster.height;
}

function lineCount(cluster: Cluster): number {
  return rows(cluster.items).filter((row) => row.text).length;
}

function demand(clusters: Cluster[], index: number, atTop: boolean): number {
  const own = clusters[index];
  let total = own.top + own.height;
  let lines = 0;
  for (let following = index + 1; following < clusters.length; following++) {
    const next = clusters[following];
    if (!clusters[following - 1].keepWithNext && !(own.keepWithNext && lines < KEPT)) break;
    if (next.breakable && !next.keepWithNext) {
      const wanted = Math.min(KEPT - lines, lineCount(next));
      total += next.top + through(next, wanted);
      lines += wanted;
    } else {
      total += next.top + next.height;
      lines += lineCount(next);
    }
  }
  return atTop ? total - own.top : total;
}

export function paginate(clusters: Cluster[], height: number): Item[][] {
  const pages: Item[][] = [[]];
  let used = 0;

  const place = (items: Item[], top: number, from: number) => {
    let bottom = from;
    for (const item of items) {
      pages[pages.length - 1].push({ ...item, y: item.y - from + used + top });
      bottom = Math.max(bottom, item.y + item.height);
    }
    used += top + (bottom - from);
  };

  for (let index = 0; index < clusters.length; index++) {
    const cluster = clusters[index];
    let rest = cluster.items;
    let first = true;
    let from = 0;
    let resigned = false;

    for (;;) {
      const top = first ? (used === 0 ? 0 : cluster.top) : 0;
      const laid = rows(rest);
      const lines = laid.filter((row) => !row.rail);
      const whole = (lines.at(-1)?.bottom ?? 0) - from;
      const asks = first && !resigned ? demand(clusters, index, used === 0) : top + whole;
      if (used + asks <= height + 0.01) {
        place(rest, top, from);
        break;
      }

      if (cluster.breakable && lines.length > KEPT) {
        let keep = 0;
        for (let count = 1; count <= lines.length; count++) {
          if (used + top + lines[count - 1].bottom - from <= height + 0.01) keep = count;
          else break;
        }
        keep = Math.min(keep, lines.length - KEPT);
        if (keep >= KEPT) {
          const head = lines.slice(0, keep);
          const tail = lines.slice(keep);
          const rails = laid.filter((row) => row.rail).flatMap((row) => row.items);
          const piece = (rail: Item, above: boolean): Item | null => {
            const y = above ? rail.y : tail[0].top;
            const to = above ? head[head.length - 1].bottom : rail.y + rail.height;
            return to - y > 0.01 ? { ...rail, y, height: to - y } : null;
          };
          const kept = (above: boolean) => rails.flatMap((rail) => piece(rail, above) ?? []);
          place([...head.flatMap((row) => row.items), ...kept(true)], top, from);
          rest = [...tail.flatMap((row) => row.items), ...kept(false)];
          from = tail[0].top;
          first = false;
          pages.push([]);
          used = 0;
          continue;
        }
      }

      if (used === 0) {
        if (first && !resigned) {
          resigned = true;
          continue;
        }
        place(rest, top, from);
        break;
      }
      pages.push([]);
      used = 0;
    }
  }
  return pages;
}
