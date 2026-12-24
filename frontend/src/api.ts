let token = '';
let refreshing: Promise<boolean> | null = null;
export class ApiError extends Error { constructor(public code: string) { super(code); } }
const send = (path: string, method: string, body?: unknown) => fetch('/api/v1' + path, {
  method, body: body ? JSON.stringify(body) : undefined,
  headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
});
// One shared refresh, because a refresh token works only once.
export const refresh = () => refreshing ??= send('/auth/refresh', 'POST')
  .then(async r => { token = r.ok ? (await r.json()).data.accessToken : ''; return r.ok; })
  .finally(() => { refreshing = null; });

export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res = await send(path, method, body);
  if (res.status === 401 && token && await refresh()) res = await send(path, method, body);
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(json?.error?.code ?? 'UNKNOWN');
  if (json.data?.accessToken) token = json.data.accessToken;
  if (path === '/auth/logout') token = '';
  return json.data;
}
