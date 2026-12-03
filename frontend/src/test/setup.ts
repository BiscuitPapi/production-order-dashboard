import { afterEach } from 'vitest';

// The auth store keeps the session in sessionStorage; start every test signed out.
afterEach(() => {
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.clear();
  }
});
