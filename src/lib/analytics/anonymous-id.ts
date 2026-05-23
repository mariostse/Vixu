const STORAGE_KEY = "vixu_anon_id";
const ID_LENGTH = 32;

function generateId(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let id = "";
  for (let i = 0; i < ID_LENGTH; i++) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

/**
 * Gets or creates an anonymous ID for the current browser session.
 * ID is persisted in localStorage and used to track anonymous users across sessions.
 */
export function getOrCreateAnonymousId(): string {
  if (typeof window === "undefined") return "";

  try {
    const existing = localStorage.getItem(STORAGE_KEY);
    if (existing && existing.length > 10) return existing;

    const newId = generateId();
    localStorage.setItem(STORAGE_KEY, newId);
    return newId;
  } catch {
    // Fallback if localStorage is not available
    return `temp_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  }
}

/**
 * Gets the current anonymous ID without creating a new one.
 * Returns null if no ID exists.
 */
export function getAnonymousId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
