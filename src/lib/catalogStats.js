// Anonymous catalog statistics: how often each ready-made design is chosen,
// bought and liked. Only the design id is sent – never photos or personal
// data. Disabled until the owner enables the Cloudflare D1 database
// (VITE_STATS_ENABLED=true, see README "Catalog statistics").
import { useEffect, useState } from 'react';

export const STATS_ENABLED = import.meta.env.VITE_STATS_ENABLED === 'true';
export const NEW_DAYS = 14;
export const RETIRE_DAYS = 90;
const DAY = 86400000;
const LIKES_KEY = 'pp_likes';

export function track(designId, event) {
  if (!STATS_ENABLED || !designId) return;
  const body = JSON.stringify({ id: designId, event });
  try {
    if (navigator.sendBeacon) navigator.sendBeacon('/api/design-event', new Blob([body], { type: 'application/json' }));
    else fetch('/api/design-event', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true });
  } catch { /* stats are best effort */ }
}

let cache = null;
export async function fetchStats() {
  if (!STATS_ENABLED) return null;
  if (cache) return cache;
  try {
    const res = await fetch('/api/design-stats');
    if (!res.ok) return null;
    cache = (await res.json()).designs || {};
    return cache;
  } catch {
    return null;
  }
}

export function useStats() {
  const [stats, setStats] = useState(null);
  useEffect(() => { fetchStats().then(setStats); }, []);
  return stats;
}

// ---- likes (remembered on this device so a person likes a design once)
function readLikes() {
  try { return new Set(JSON.parse(localStorage.getItem(LIKES_KEY)) || []); } catch { return new Set(); }
}
export function useLikes() {
  const [likes, setLikes] = useState(readLikes);
  const toggle = (id) => {
    const next = new Set(likes);
    if (next.has(id)) { next.delete(id); track(id, 'unlike'); } else { next.add(id); track(id, 'like'); }
    setLikes(next);
    try { localStorage.setItem(LIKES_KEY, JSON.stringify([...next])); } catch { /* ignore */ }
  };
  return [likes, toggle];
}

export const isNew = (d, now = Date.now()) => now - Date.parse(d.added) < NEW_DAYS * DAY;

/** Popularity score: purchases weigh most, then likes, then selections. */
export const score = (s) => (s ? (s.purchase || 0) * 5 + (s.like || 0) * 2 + (s.select || 0) : 0);

/**
 * Hide ("retire") designs older than 90 days that nobody bought in the last
 * 90 days. Only applies when statistics are available. Retired designs are
 * hidden, not deleted, so they can come back.
 */
export function isRetired(d, stats, now = Date.now()) {
  if (!stats) return false;
  if (now - Date.parse(d.added) < RETIRE_DAYS * DAY) return false;
  const last = stats[d.id]?.lastPurchase;
  return !last || now - Date.parse(last) > RETIRE_DAYS * DAY;
}

/** Sorted, filtered list for a theme ('popular' = all themes by score). */
export function catalogList(designs, theme, stats, now = Date.now()) {
  const live = designs.filter((d) => !isRetired(d, stats, now));
  const list = theme === 'popular' ? live : live.filter((d) => d.theme === theme);
  // Popular first, then realistic masterpieces before illustrations, then newest.
  const art = (d) => (d.kind === 'remote' || d.kind === 'original' ? 2 : d.kind === 'art' ? 1 : 0); // own designs first
  return [...list].sort((a, b) => score(stats?.[b.id]) - score(stats?.[a.id]) || art(b) - art(a) || (isNew(b, now) - isNew(a, now)));
}
