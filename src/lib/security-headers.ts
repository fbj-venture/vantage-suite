/** Sent with every response (set as a Nitro route rule in vite.config.ts). */
export const SECURITY_HEADERS = {
  // No other site may show the app in a frame (clickjacking).
  "X-Frame-Options": "DENY",
  // The browser must trust the declared content type.
  "X-Content-Type-Options": "nosniff",
  // Other sites learn only our origin, never a path such as a password link.
  "Referrer-Policy": "strict-origin-when-cross-origin",
  // HTTPS only, for a year. Browsers ignore this over plain HTTP, so local dev is unaffected.
  // Subdomains are left out, as other services on the domain may not be ready for it.
  "Strict-Transport-Security": "max-age=31536000",
}
