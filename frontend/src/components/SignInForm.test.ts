import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '../stores/auth';
import { jsonResponse } from '../test/fixtures';
import SignInForm from './SignInForm.vue';

const fetchMock = vi.fn<typeof fetch>();
let wrapper: VueWrapper | undefined;
let opener: HTMLButtonElement;

beforeEach(() => {
  setActivePinia(createPinia());
  vi.stubGlobal('fetch', fetchMock);
  opener = document.createElement('button');
  opener.textContent = 'Sign in';
  document.body.append(opener);
  opener.focus();
  useAuthStore().openSignIn();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function mountForm(): VueWrapper {
  wrapper = mount(SignInForm, { attachTo: document.body });
  return wrapper;
}

const input = (w: VueWrapper, name: 'username' | 'password') =>
  w.get<HTMLInputElement>(`#sign-in-${name}`);

async function submit(w: VueWrapper): Promise<void> {
  await w.get('form').trigger('submit');
  await flushPromises();
}

describe('SignInForm', () => {
  it('has labelled username and password fields and focuses the username', () => {
    const w = mountForm();

    expect(w.get('label[for="sign-in-username"]').text()).toBe('Username');
    expect(w.get('label[for="sign-in-password"]').text()).toBe('Password');
    expect(input(w, 'username').attributes('autocomplete')).toBe('username');
    expect(input(w, 'password').attributes('type')).toBe('password');
    expect(input(w, 'password').attributes('autocomplete')).toBe('current-password');
    expect(document.activeElement).toBe(input(w, 'username').element);
  });

  it('shows linked errors for empty fields and focuses the first one, without calling the API', async () => {
    const w = mountForm();

    await submit(w);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(w.get('#sign-in-username-error').text()).toBe('Enter your username.');
    expect(w.get('#sign-in-password-error').text()).toBe('Enter your password.');
    expect(input(w, 'username').attributes('aria-invalid')).toBe('true');
    expect(input(w, 'username').attributes('aria-describedby')).toBe('sign-in-username-error');
    expect(input(w, 'password').attributes('aria-describedby')).toBe('sign-in-password-error');
    expect(document.activeElement).toBe(input(w, 'username').element);
  });

  it('focuses the password when only it is missing', async () => {
    const w = mountForm();
    await input(w, 'username').setValue('test-user');

    await submit(w);

    expect(w.find('#sign-in-username-error').exists()).toBe(false);
    expect(document.activeElement).toBe(input(w, 'password').element);
  });

  it('signs in with the trimmed username and closes the form', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ token: 'test-token', expiresAt: '2999-01-01T00:00:00.000Z' }),
    );
    const w = mountForm();
    await input(w, 'username').setValue('  test-user ');
    await input(w, 'password').setValue('test-password');

    await submit(w);

    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      username: 'test-user',
      password: 'test-password',
    });
    const auth = useAuthStore();
    expect(auth.isSignedIn).toBe(true);
    expect(auth.signInOpen).toBe(false);
  });

  it('shows the server message, clears the password and focuses the username after a 401', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ error: { message: 'Invalid username or password' } }, 401),
    );
    const w = mountForm();
    await input(w, 'username').setValue('test-user');
    await input(w, 'password').setValue('wrong');

    await submit(w);

    const alert = w.get('[role="alert"]');
    expect(alert.text()).toBe('Invalid username or password');
    expect(alert.attributes('id')).toBe('sign-in-form-error');
    expect(input(w, 'username').attributes('aria-describedby')).toBe('sign-in-form-error');
    expect(input(w, 'password').element.value).toBe('');
    expect(document.activeElement).toBe(input(w, 'username').element);
    expect(useAuthStore().isSignedIn).toBe(false);
  });

  it('keeps focus on the submit button while signing in (aria-disabled, not disabled)', async () => {
    let resolve: (r: Response) => void = () => undefined;
    fetchMock.mockReturnValue(new Promise<Response>((r) => (resolve = r)));
    const w = mountForm();
    await input(w, 'username').setValue('test-user');
    await input(w, 'password').setValue('test-password');
    const submitButton = w.get('button[type="submit"]');

    await w.get('form').trigger('submit');

    expect(submitButton.attributes('aria-disabled')).toBe('true');
    expect(submitButton.attributes('disabled')).toBeUndefined();
    expect(submitButton.text()).toBe('Signing in…');
    resolve(jsonResponse({ token: 'test-token', expiresAt: '2999-01-01T00:00:00.000Z' }));
    await flushPromises();
  });

  it('Cancel closes the form and returns focus to the button that opened it', async () => {
    const w = mountForm();

    await w.findAll('button').find((b) => b.text() === 'Cancel')?.trigger('click');
    await flushPromises();

    expect(useAuthStore().signInOpen).toBe(false);
    expect(document.activeElement).toBe(opener);
  });
});
