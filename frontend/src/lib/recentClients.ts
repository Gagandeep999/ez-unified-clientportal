// "Recently opened" clients for each staff member, kept in this browser only
// (no server storage needed; it's a convenience, not a record).

const MAX_RECENT = 30;

function key(uid: string) {
  return `ezpath-recent-clients:${uid}`;
}

export type RecentClient = { id: string; openedAt: number };

export function readRecentClients(uid: string): RecentClient[] {
  try {
    const value = JSON.parse(window.localStorage.getItem(key(uid)) ?? "[]") as unknown;
    return Array.isArray(value)
      ? value.filter((row): row is RecentClient => typeof row?.id === "string" && typeof row?.openedAt === "number")
      : [];
  } catch {
    return [];
  }
}

export function recordRecentClient(uid: string, id: string) {
  try {
    const rows = [{ id, openedAt: Date.now() }, ...readRecentClients(uid).filter((row) => row.id !== id)];
    window.localStorage.setItem(key(uid), JSON.stringify(rows.slice(0, MAX_RECENT)));
  } catch {
    // Private browsing or storage full: just skip it.
  }
}

export function readPreference(name: string, fallback: string) {
  try {
    return window.localStorage.getItem(`ezpath-pref:${name}`) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writePreference(name: string, value: string) {
  try {
    window.localStorage.setItem(`ezpath-pref:${name}`, value);
  } catch {
    // ignore
  }
}
