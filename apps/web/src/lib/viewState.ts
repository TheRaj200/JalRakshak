let account = '';
const prefix = 'jalrakshak-view:';
export function setViewAccount(id: string) { account = id; }
export function readViewState<T>(key: string, fallback: T): T {
  if (!account) return fallback;
  try { const raw = sessionStorage.getItem(`${prefix}${account}:${key}`); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
}
export function writeViewState(key: string, value: unknown) {
  if (!account) return;
  try { sessionStorage.setItem(`${prefix}${account}:${key}`, JSON.stringify(value)); } catch { /* Storage is optional. */ }
}
export function clearViewState() {
  try { for (const key of Object.keys(sessionStorage)) if (key.startsWith(prefix)) sessionStorage.removeItem(key); } catch { /* Storage may be unavailable. */ }
  account = '';
}
export function readListState(key: string) {
  const value = readViewState<unknown>(key, null) as { page?: number; pageSize?: number; filters?: Record<string, unknown> } | null;
  return {
    page: Number.isInteger(value?.page) && value!.page! >= 1 && value!.page! <= 100000 ? value!.page! : 1,
    pageSize: [10, 25, 50].includes(value?.pageSize ?? 0) ? value!.pageSize! : 10,
    filters: Object.fromEntries(Object.entries(value?.filters ?? {}).filter(([, v]) => typeof v === 'string' && v.length <= 180)) as Record<string, string>,
  };
}
