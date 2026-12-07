// Konfigurasi koneksi ke Backend SQLite (Laptop / Server)
export const BACKEND_PORT = 5000;
export const DEFAULT_API_BASE = 'http://10.53.0.106:5000';

export function resolveApiUrlFromHostUri(
  hostUri?: string | null,
  port = BACKEND_PORT
): string | null {
  if (!hostUri || typeof hostUri !== 'string') return null;
  const trimmed = hostUri.trim();
  if (!trimmed) return null;

  const withoutScheme = trimmed.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//, '');
  const authority = withoutScheme.split('/')[0];
  if (!authority) return null;

  const hostname = authority.startsWith('[')
    ? authority.slice(0, authority.indexOf(']') + 1)
    : authority.split(':')[0];

  if (!hostname) return null;

  const lower = hostname.toLowerCase();
  if (lower.endsWith('.exp.direct') || lower.includes('ngrok')) {
    return null;
  }

  return `http://${hostname}:${port}`;
}

export function resolveDefaultApiBase(hostUri?: string | null): string {
  return resolveApiUrlFromHostUri(hostUri) ?? DEFAULT_API_BASE;
}
