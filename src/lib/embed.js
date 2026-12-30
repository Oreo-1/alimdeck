// Decides whether a server app allows being shown inside a tab.

/** Response headers to true/false. The tab has another port, so "same origin" rules block it too. */
export function allowsEmbedding(headers) {
  const get = (name) => Object.entries(headers ?? {}).find(([key]) => key.toLowerCase() === name)?.[1];

  // frame-ancestors replaces X-Frame-Options when both are sent.
  const ancestors = /(?:^|[;,])\s*frame-ancestors\s+([^;,]*)/i.exec(get('content-security-policy') ?? '');
  if (ancestors) {
    return ancestors[1].trim().split(/\s+/).some((s) => /^(\*|http:|http:\/\/\*(:\*)?|(http:\/\/)?127\.0\.0\.1:\*)$/i.test(s));
  }
  return !/\b(deny|sameorigin)\b/i.test(get('x-frame-options') ?? '');
}

/** Next address of a redirect: { url } on the same origin, { external } elsewhere, or null. */
export function redirectTarget(status, headers, url) {
  if (![301, 302, 303, 307, 308].includes(status)) return null;
  const location = Object.entries(headers ?? {}).find(([key]) => key.toLowerCase() === 'location')?.[1];
  if (!location || !URL.canParse(location, url)) return null;
  const next = new URL(location, url);
  return next.origin === new URL(url).origin ? { url: next.href } : { external: next.origin };
}
