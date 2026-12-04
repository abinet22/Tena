// In-memory session token store (kept in JS memory, never persisted in localStorage/sessionStorage)
let activeBearerToken: string | null = null;

export function setAuthToken(token: string | null): void {
  activeBearerToken = token && token.trim() ? token.trim() : null;
}

export function getAuthToken(): string | null {
  return activeBearerToken;
}

export function clearAuthToken(): void {
  activeBearerToken = null;
}

export function buildAuthHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  if (activeBearerToken) {
    headers.Authorization = `Bearer ${activeBearerToken}`;
  }
  return headers;
}
