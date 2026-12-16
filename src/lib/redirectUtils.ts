export function resolveSafeRedirect(
  target: string | null | undefined,
  origin: string,
  fallback = '/dashboard'
): string {
  const raw = (target || '').trim();
  if (!raw || raw.startsWith('//') || raw.includes('\\') || /[\u0000-\u001f\u007f]/.test(raw)) {
    return fallback;
  }
  try {
    const url = new URL(raw, origin);
    if (url.origin !== origin) {
      return fallback;
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
