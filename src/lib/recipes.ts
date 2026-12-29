import { getCollection, type CollectionEntry } from 'astro:content';
import { HIDDEN_TAGS } from '../config';

export type Recipe = CollectionEntry<'recipes'>;

export async function getRecipes(): Promise<Recipe[]> {
  const all = await getCollection('recipes');
  return all.sort((a, b) => a.data.title.localeCompare(b.data.title, 'en', { sensitivity: 'base' }));
}

export const visibleTags = (r: Recipe) => r.data.tags.filter((t) => !HIDDEN_TAGS.includes(t));

const SPECIAL: Record<string, string> = { bbq: 'BBQ' };
export const tagLabel = (t: string) => SPECIAL[t] ?? t.replace(/-/g, ' ');
export const tagUrl = (t: string) => `/tags/${t}/`;

/** Tags with their recipe counts, most used first. */
export function tagCounts(recipes: Recipe[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const r of recipes) for (const t of visibleTags(r)) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** Plain text of the first body paragraph, for cards and page descriptions. */
export function excerpt(r: Recipe): string {
  if (r.data.description) return r.data.description;
  const blocks = (r.body ?? '').split(/\n\s*\n/).map((b) => b.trim());
  const para = blocks.find((b) => b && !/^(#|!\[|[-*+] |\d+\. |>|\||```|\*\*[^*]+\*\*$)/.test(b));
  if (!para) return '';
  return para
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|\*|_|`)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export const servingsLabel = (s?: string) => (s ? (/^\d+$/.test(s) ? `Serves ${s}` : s) : undefined);

/**
 * Each recipe gets a poster colour from its main ingredient or kind, so the
 * same recipe is the same colour everywhere. The first tag in this list wins.
 */
const SWATCH_BY_TAG: [string, string][] = [
  ['lamb', 'leaf'],
  ['pork', 'pink'],
  ['beef', 'tomato'],
  ['chicken', 'ocean'],
  ['fish', 'ocean'],
  ['pizza', 'black'],
  ['bread', 'mustard'],
  ['pasta', 'orange'],
  ['breakfast', 'orange'],
  ['sandwich', 'mustard'],
  ['salad', 'mint'],
  ['sauce', 'mint'],
  ['side', 'mint'],
];
const SWATCHES = ['tomato', 'mustard', 'pink', 'ocean', 'leaf', 'orange', 'mint', 'black'];

export function swatch(r: Recipe): string {
  const tags = visibleTags(r);
  const hit = SWATCH_BY_TAG.find(([t]) => tags.includes(t));
  if (hit) return hit[1];
  let h = 0;
  for (const ch of r.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SWATCHES[h % SWATCHES.length];
}

/** Colour for a tag chip, where the tag picks a recipe colour. */
export const tagSwatch = (t: string) => SWATCH_BY_TAG.find(([tag]) => tag === t)?.[1];

/** The number of servings when it's a plain number, so amounts can scale. */
export const servingsBase = (s?: string) => (s && /^\d+$/.test(s) && Number(s) > 0 ? Number(s) : undefined);
