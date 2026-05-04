import type { SerializeOptions } from "cookie";

/**
 * Use browser session cookies (omit Max-Age / Expires) so closing the browser
 * drops the Supabase auth session. Preserves `maxAge: 0` clears from Supabase.
 */
export function sessionOnlySerializeOptions(
  options?: SerializeOptions | null,
): SerializeOptions {
  if (!options) {
    return { path: "/" };
  }
  if (options.maxAge === 0) {
    return options;
  }
  const { maxAge: _maxAge, expires: _expires, ...rest } = options;
  return rest;
}
