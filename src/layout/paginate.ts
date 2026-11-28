// Where a column is cut into pages. A cluster that does not fit moves whole
// to the next page, unless it is a list or a long paragraph, which is cut
// between its lines; a title takes the first lines of what it titles with it,
// and a cut never leaves one line alone at either edge.
import type { Item } from "./document";
import type { Cluster } from "./flow";

/** The lines a list keeps together at each edge of a page. */
const KEPT = 2;

interface Row {
  /** What puts the items on one line: the top of their text, rounded. */
  tag: number;
  top: number;
  bottom: number;
  items: Item[];
}

/** A cluster's items by line: the text that shares a line's top, and each mark of its own. */
function rows(items: Item[]): Row[] {
  const found: Row[] = [];
  for (const item of items) {
    const tag = item.kind === "text" ? Math.round(item.y * 10) / 10 : item.y;
    const row = found.find((candidate) => candidate.tag === tag);
    if (row) {
      row.items.push(item);
      row.bottom = Math.max(row.bottom, item.y + item.height);
    } else {
      found.push({ tag, top: item.y, bottom: item.y + item.height, items: [item] });
    }
  }
  return found;
}

/** How far down a cluster is after its first `count` lines. */
function through(cluster: Cluster, count: number): number {
  const lines = rows(cluster.items);
  return lines.length > count ? lines[count - 1].bottom : cluster.height;
}

/** What a cluster asks of the page it starts on: all of itself, and the first lines of what it keeps with it. */
function demand(clusters: Cluster[], index: number, atTop: boolean): number {
  const own = clusters[index];
  let total = own.top + own.height;
  // A title takes what it titles with it; when that keeps with the next in turn, the chain goes on.
  for (let following = index + 1; clusters[following - 1].keepWithNext && following < clusters.length; following++) {
    const next = clusters[following];
    total += next.top + (next.breakable && !next.keepWithNext ? through(next, KEPT) : next.height);
  }
  return atTop ? total - own.top : total;
}

/**
 * Places a column's clusters on pages of `height` points of room, each page's
* items in that page's coordinates from its margins' corner.
 */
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
    // A cluster that not even an empty page holds is put down as it is, over the edge.
    let resigned = false;

    for (;;) {
      const top = first ? (used === 0 ? 0 : cluster.top) : 0;
      const whole = rows(rest).at(-1)?.bottom ?? 0;
      const asks = first && !resigned ? demand(clusters, index, used === 0) : top + whole;
      if (used + asks <= height + 0.01) {
        place(rest, top, 0);
        break;
      }

      // A list is cut between its lines, keeping `KEPT` on each side.
      const lines = rows(rest);
      if (cluster.breakable && lines.length > KEPT) {
        let keep = 0;
        for (let count = 1; count <= lines.length; count++) {
          if (used + top + lines[count - 1].bottom <= height + 0.01) keep = count;
          else break;
        }
        keep = Math.min(keep, lines.length - KEPT);
        if (keep >= KEPT) {
          const head = lines.slice(0, keep);
          place(head.flatMap((line) => line.items), top, 0);
          rest = lines.slice(keep).flatMap((line) => line.items);
          first = false;
          pages.push([]);
          used = 0;
          continue;
        }
      }

      if (used === 0) {
        if (first && !resigned) {
          // Nothing it keeps with it fits on a page with it: put it down and let that follow.
          resigned = true;
          continue;
        }
        place(rest, top, 0);
        break;
      }
      pages.push([]);
      used = 0;
    }
  }
  return pages;
}
