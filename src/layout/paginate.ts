// Where a column is cut into pages. A cluster that does not fit moves whole
// to the next page, unless it is a list or a long paragraph, which is cut
// between its lines; a title takes the first lines of what it titles with it,
// and a cut never leaves one line alone at either edge. What a cut leaves for
// the next page starts that page where the cluster started the one before.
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
  /** A line of text, and not a mark of its own. */
  text: boolean;
  /** A mark that runs down the lines after it, as a template's rail does: a cut gives each side its own length of it. */
  rail: boolean;
}

/**
 * A cluster's items by line, from the top down: the text that shares a line's
 * top, each mark that lies within a line's span (the dot on a rail) with that
 * line, and any other mark as a line of its own.
 */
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
    // A mark that lies within one line's span goes where that line goes.
    const within = found.find((row) => row.text && item.y >= row.top - 0.5 && item.y + item.height <= row.bottom + 0.5);
    if (within) within.items.push(item);
    else found.push({ tag: item.y, top: item.y, bottom: item.y + item.height, items: [item], text: false, rail: false });
  }
  // From the top down, a line before a mark that starts where it does: the runtime's sort need not keep equals in order.
  found.sort((a, b) => a.top - b.top || Number(b.text) - Number(a.text));
  for (const row of found) row.rail = !row.text && found.some((later) => later.text && later.top > row.top && later.top < row.bottom - 0.5);
  return found;
}

/** How far down a cluster is after its first `count` lines; nothing, when none are asked for. */
function through(cluster: Cluster, count: number): number {
  if (count <= 0) return 0;
  const lines = rows(cluster.items).filter((row) => !row.rail);
  return lines.length > count ? lines[count - 1].bottom : cluster.height;
}

/** How many lines of text a cluster holds. */
function lineCount(cluster: Cluster): number {
  return rows(cluster.items).filter((row) => row.text).length;
}

/**
 * What a cluster asks of the page it starts on: all of itself, and what has
 * to be on the page with it. A title takes what it titles with it, and the
 * chain goes on while each keeps with the next; it also goes on until `KEPT`
 * lines stand under the title, so that one short record (a school and its
 * degree, on a line of its own) does not leave it at the foot of a page.
 */
function demand(clusters: Cluster[], index: number, atTop: boolean): number {
  const own = clusters[index];
  let total = own.top + own.height;
  // The lines gathered under the cluster so far.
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

/**
 * Places a column's clusters on pages of `height` points of room, each page's
 * items in that page's coordinates from its margins' corner. A cluster cut
 * at a page's end continues on the next page from that page's top.
 */
export function paginate(clusters: Cluster[], height: number): Item[][] {
  const pages: Item[][] = [[]];
  let used = 0;

  /** Puts `items` down `top` points below what is there, their tops measured from `from`: where what is left of a cluster starts. */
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
    // Where what is left of the cluster starts, in the cluster's own coordinates: the lines left on the pages before are not room.
    let from = 0;
    // A cluster that not even an empty page holds is put down as it is, over the edge.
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

      // A list is cut between its lines, keeping `KEPT` on each side.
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
          // A rail is cut where its lines are: the lines before the cut keep its length down to them, the ones after the rest.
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
          // Nothing it keeps with it fits on a page with it: put it down and let that follow.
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
