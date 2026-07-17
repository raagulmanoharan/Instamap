// Dead-simple JSON-file persistence for the saved list. Good enough for a
// private two-person tool; swap for SQLite/Postgres later without touching the
// rest of the app.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import type { SavedReel } from "./types.js";

const here = dirname(fileURLToPath(import.meta.url));
const dataPath = resolve(here, config.dataFile);

async function readAll(): Promise<SavedReel[]> {
  try {
    return JSON.parse(await readFile(dataPath, "utf8")) as SavedReel[];
  } catch {
    return [];
  }
}

async function writeAll(items: SavedReel[]): Promise<void> {
  await mkdir(dirname(dataPath), { recursive: true });
  await writeFile(dataPath, JSON.stringify(items, null, 2));
}

export async function list(): Promise<SavedReel[]> {
  return (await readAll()).sort((a, b) => b.addedAt.localeCompare(a.addedAt));
}

export async function findByShortcode(shortcode: string): Promise<SavedReel | undefined> {
  return (await readAll()).find((r) => r.signals.shortcode === shortcode);
}

export async function add(item: SavedReel): Promise<void> {
  const items = await readAll();
  items.push(item);
  await writeAll(items);
}

export async function setVisited(id: string, visited: boolean): Promise<SavedReel | undefined> {
  const items = await readAll();
  const item = items.find((r) => r.id === id);
  if (!item) return undefined;
  item.visited = visited;
  await writeAll(items);
  return item;
}

export async function remove(id: string): Promise<boolean> {
  const items = await readAll();
  const next = items.filter((r) => r.id !== id);
  if (next.length === items.length) return false;
  await writeAll(next);
  return true;
}
