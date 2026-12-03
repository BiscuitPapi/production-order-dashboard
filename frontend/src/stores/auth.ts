import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { login } from '../api/auth';

export const SESSION_STORAGE_KEY = 'pod.auth';
export const SESSION_EXPIRED_MESSAGE = 'Your session has expired. Please sign in again.';
export const SIGNED_OUT_MESSAGE = 'Signed out';

export interface Session {
  token: string;
  username: string;
  /** ISO 8601. */
  expiresAt: string;
}

function isSession(value: unknown): value is Session {
  return (
    typeof value === 'object' &&
    value !== null &&
    'token' in value &&
    typeof value.token === 'string' &&
    'username' in value &&
    typeof value.username === 'string' &&
    'expiresAt' in value &&
    typeof value.expiresAt === 'string'
  );
}

function isExpired(session: Session): boolean {
  const expiresAt = Date.parse(session.expiresAt);
  return Number.isNaN(expiresAt) || expiresAt <= Date.now();
}

/**
 * sessionStorage can be missing or throw (privacy modes, storage disabled), so every
 * access is wrapped: the app then works with the in-memory session only.
 */
function readStoredSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (raw === null) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (isSession(parsed) && !isExpired(parsed)) {
      return parsed;
    }
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Unreadable storage or bad JSON: start signed out.
  }
  return null;
}

function writeStoredSession(session: Session | null): void {
  try {
    if (session === null) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Storage unavailable: the session still lives in memory for this page.
  }
}

/**
 * The signed-in demo user. Reads are public; creating orders and changing status need
 * the token. The token lives here and in sessionStorage (cleared when the tab closes).
 */
export const useAuthStore = defineStore('auth', () => {
  const session = ref<Session | null>(readStoredSession());
  /** Whether the sign-in form is showing. */
  const signInOpen = ref(false);
  /** Text for the app bar's live region: signed in, signed out, session expired. */
  const message = ref('');

  const isSignedIn = computed(() => session.value !== null);
  const token = computed(() => session.value?.token ?? null);
  const username = computed(() => session.value?.username ?? '');

  /** Rethrows ApiError, so the form can show the server's message. */
  async function signIn(name: string, password: string): Promise<void> {
    const result = await login(name, password);
    session.value = { token: result.token, username: name, expiresAt: result.expiresAt };
    writeStoredSession(session.value);
    signInOpen.value = false;
    message.value = `Signed in as ${name}`;
  }

  /** Clears the token. `expired` is used when the server answered 401 mid-session. */
  function signOut(reason?: 'expired'): void {
    session.value = null;
    writeStoredSession(null);
    signInOpen.value = false;
    message.value = reason === 'expired' ? SESSION_EXPIRED_MESSAGE : SIGNED_OUT_MESSAGE;
  }

  function openSignIn(): void {
    signInOpen.value = true;
  }

  function closeSignIn(): void {
    signInOpen.value = false;
  }

  return {
    session,
    signInOpen,
    message,
    isSignedIn,
    token,
    username,
    signIn,
    signOut,
    openSignIn,
    closeSignIn,
  };
});
