import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { SESSION_STORAGE_KEY, useAuthStore } from '../stores/auth';
import { storeTestSession } from '../test/fixtures';
import AuthBar from './AuthBar.vue';

beforeEach(() => {
  setActivePinia(createPinia());
});

describe('AuthBar', () => {
  it('offers Sign in when signed out, and hides it while the form is open', async () => {
    const w = mount(AuthBar);

    expect(w.find('[data-test="signed-in-as"]').exists()).toBe(false);
    await w.get('button').trigger('click');

    expect(useAuthStore().signInOpen).toBe(true);
    expect(w.find('button').exists()).toBe(false);
  });

  it('shows who is signed in and signs out', async () => {
    storeTestSession('test-user');
    const w = mount(AuthBar);

    expect(w.get('[data-test="signed-in-as"]').text()).toBe('Signed in as test-user');
    const signOut = w.get('button');
    expect(signOut.text()).toBe('Sign out');

    await signOut.trigger('click');
    await flushPromises();

    expect(useAuthStore().isSignedIn).toBe(false);
    expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    expect(w.get('button').text()).toBe('Sign in');
  });

  it('announces auth changes in a live region that is always present', async () => {
    const w = mount(AuthBar);
    const region = w.get('[data-test="auth-live-region"]');
    expect(region.attributes('role')).toBe('status');
    expect(region.text()).toBe('');

    useAuthStore().signOut('expired');
    await flushPromises();

    expect(w.get('[data-test="auth-live-region"]').text()).toBe(
      'Your session has expired. Please sign in again.',
    );
  });
});
