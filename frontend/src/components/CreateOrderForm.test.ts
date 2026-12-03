import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, makeOrder, makePage, storeTestSession } from '../test/fixtures';
import { SESSION_EXPIRED_MESSAGE, useAuthStore } from '../stores/auth';
import CreateOrderForm from './CreateOrderForm.vue';

const fetchMock = vi.fn<typeof fetch>();
let wrapper: VueWrapper | undefined;

beforeEach(() => {
  vi.stubEnv('TZ', 'UTC');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-04T10:00:00Z'));
  setActivePinia(createPinia());
  // Signed in: the form only shows for a signed-in user.
  storeTestSession();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function mountForm(): VueWrapper {
  wrapper = mount(CreateOrderForm, { attachTo: document.body });
  return wrapper;
}

const field = (w: VueWrapper, name: 'productName' | 'quantity' | 'dueDate') =>
  w.get<HTMLInputElement>(`#new-order-${name}`);

async function fill(
  w: VueWrapper,
  values: { productName?: string; quantity?: string; dueDate?: string },
): Promise<void> {
  if (values.productName !== undefined) await field(w, 'productName').setValue(values.productName);
  if (values.quantity !== undefined) await field(w, 'quantity').setValue(values.quantity);
  if (values.dueDate !== undefined) await field(w, 'dueDate').setValue(values.dueDate);
}

async function submit(w: VueWrapper): Promise<void> {
  await w.get('form').trigger('submit');
  await flushPromises();
}

const VALID = { productName: 'Gear housing', quantity: '12', dueDate: '2026-12-31' };

/** POST answers with `created`, then the background list refetch. */
function mockCreateSuccess(id = 47): void {
  fetchMock
    .mockResolvedValueOnce(jsonResponse(makeOrder({ id, productName: 'Gear housing' }), 201))
    .mockResolvedValueOnce(jsonResponse(makePage([], 0)));
}

function errorText(w: VueWrapper, name: string): string | undefined {
  const input = field(w, name as 'productName');
  const describedBy = input.attributes('aria-describedby');
  return describedBy === undefined ? undefined : w.find(`#${describedBy}`).text();
}

describe('CreateOrderForm', () => {
  it('has a heading and a visible label for each field', () => {
    const w = mountForm();

    expect(w.get('h2').text()).toBe('New order');
    expect(w.findAll('label').map((l) => [l.text(), l.attributes('for')])).toEqual([
      ['Product Name', 'new-order-productName'],
      ['Quantity', 'new-order-quantity'],
      ['Due Date', 'new-order-dueDate'],
    ]);
    const quantity = field(w, 'quantity');
    expect(quantity.attributes()).toMatchObject({ type: 'number', min: '1', step: '1', inputmode: 'numeric' });
    expect(w.get('form').attributes('novalidate')).toBeDefined();
  });

  it("sets the due date's min to the local today", () => {
    const w = mountForm();

    expect(field(w, 'dueDate').attributes()).toMatchObject({ type: 'date', min: '2026-12-04' });
  });

  it.each([
    ['empty name', { productName: '' }, 'productName', 'Enter a product name.'],
    ['whitespace name', { productName: '   ' }, 'productName', 'Enter a product name.'],
    ['name over 100', { productName: 'x'.repeat(101) }, 'productName', 'Product name must be 100 characters or fewer.'],
    ['empty quantity', { quantity: '' }, 'quantity', 'Enter a quantity.'],
    ['quantity 0', { quantity: '0' }, 'quantity', 'Quantity must be a whole number greater than 0.'],
    ['decimal quantity', { quantity: '1.5' }, 'quantity', 'Quantity must be a whole number greater than 0.'],
    ['missing date', { dueDate: '' }, 'dueDate', 'Enter a due date.'],
    ['past date', { dueDate: '2026-12-03' }, 'dueDate', 'Due date cannot be in the past.'],
  ])('shows a linked error for %s and sends nothing', async (_case, override, name, message) => {
    const w = mountForm();
    await fill(w, { ...VALID, ...override });

    await submit(w);

    const input = field(w, name as 'productName');
    expect(input.attributes('aria-invalid')).toBe('true');
    expect(errorText(w, name)).toBe(message);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not validate while typing, only on submit', async () => {
    const w = mountForm();

    await fill(w, { productName: '   ', quantity: '0' });

    expect(w.findAll('[aria-invalid]')).toHaveLength(0);
  });

  it('moves focus to the first invalid field', async () => {
    const w = mountForm();
    await fill(w, { productName: 'Gear housing', quantity: '0', dueDate: '' });

    await submit(w);

    expect(document.activeElement).toBe(field(w, 'quantity').element);
    expect(field(w, 'productName').attributes('aria-invalid')).toBeUndefined();
    expect(field(w, 'dueDate').attributes('aria-invalid')).toBe('true');
  });

  it('removes the error marking once the field is fixed and resubmitted', async () => {
    const w = mountForm();
    await fill(w, { ...VALID, quantity: '0' });
    await submit(w);

    mockCreateSuccess();
    await fill(w, { quantity: '5' });
    await submit(w);

    expect(field(w, 'quantity').attributes('aria-invalid')).toBeUndefined();
    expect(field(w, 'quantity').attributes('aria-describedby')).toBeUndefined();
  });

  it('maps server 400 field problems to the matching fields and focuses the first', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          error: {
            message: 'Validation failed',
            details: [
              { path: 'dueDate', message: 'dueDate must not be before today (UTC)' },
              { path: 'productName', message: 'productName must not be empty' },
            ],
          },
        },
        400,
      ),
    );
    const w = mountForm();
    await fill(w, VALID);

    await submit(w);

    expect(errorText(w, 'dueDate')).toBe('dueDate must not be before today (UTC)');
    expect(errorText(w, 'productName')).toBe('productName must not be empty');
    expect(document.activeElement).toBe(field(w, 'productName').element);
    expect(w.find('[role="alert"]').exists()).toBe(false);
  });

  it('shows server problems that match no field in a form-level alert', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          error: {
            message: 'Validation failed',
            details: [{ path: 'priority', message: 'Unknown field' }],
          },
        },
        400,
      ),
    );
    const w = mountForm();
    await fill(w, VALID);

    await submit(w);

    expect(w.get('[role="alert"]').text()).toBe('Unknown field');
    expect(w.findAll('[aria-invalid]')).toHaveLength(0);
  });

  it('shows a server error without details in the alert', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: { message: 'Internal server error' } }, 500));
    const w = mountForm();
    await fill(w, VALID);

    await submit(w);

    expect(w.get('[role="alert"]').text()).toBe('Internal server error');
    expect(field(w, 'productName').element.value).toBe('Gear housing');
  });

  it('on success clears the form, focuses Product Name and announces the new order', async () => {
    mockCreateSuccess(47);
    const w = mountForm();
    await fill(w, { ...VALID, productName: '  Gear housing  ' });

    await submit(w);

    const post = fetchMock.mock.calls[0];
    expect(post?.[0]).toBe('/api/orders');
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      productName: 'Gear housing',
      quantity: 12,
      dueDate: '2026-12-31',
    });
    expect(field(w, 'productName').element.value).toBe('');
    expect(field(w, 'quantity').element.value).toBe('');
    expect(field(w, 'dueDate').element.value).toBe('');
    expect(document.activeElement).toBe(field(w, 'productName').element);
    expect(w.get('[data-test="form-live-region"]').attributes('role')).toBe('status');
    expect(w.get('[data-test="form-live-region"]').text()).toBe('Order 47 created');
  });

  it('marks the button busy while submitting and ignores a second submit', async () => {
    let resolvePost: (response: Response) => void = () => undefined;
    fetchMock
      .mockReturnValueOnce(new Promise<Response>((resolve) => (resolvePost = resolve)))
      .mockResolvedValueOnce(jsonResponse(makePage([], 0)));
    const w = mountForm();
    await fill(w, VALID);

    await w.get('form').trigger('submit');
    await w.get('form').trigger('submit');

    const button = w.get('button[type="submit"]');
    expect(button.text()).toBe('Creating…');
    // aria-disabled, not disabled, so focus is not dropped.
    expect(button.attributes('aria-disabled')).toBe('true');
    expect(button.attributes('disabled')).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolvePost(jsonResponse(makeOrder({ id: 48 }), 201));
    await flushPromises();

    expect(button.text()).toBe('Create order');
    expect(button.attributes('aria-disabled')).toBeUndefined();
    expect(fetchMock.mock.calls.filter((call) => call[1]?.method === 'POST')).toHaveLength(1);
  });

  it('keeps focus on the button while submitting and after a server error', async () => {
    let resolvePost: (response: Response) => void = () => undefined;
    fetchMock.mockReturnValueOnce(new Promise<Response>((resolve) => (resolvePost = resolve)));
    const w = mountForm();
    await fill(w, VALID);
    const button = w.get<HTMLButtonElement>('button[type="submit"]');
    button.element.focus();

    await w.get('form').trigger('submit');
    expect(document.activeElement).toBe(button.element);

    resolvePost(jsonResponse({ error: { message: 'Internal server error' } }, 500));
    await flushPromises();

    expect(w.get('[role="alert"]').text()).toBe('Internal server error');
    expect(document.activeElement).toBe(button.element);
    expect(document.activeElement).not.toBe(document.body);
  });
});

describe('CreateOrderForm: signed out', () => {
  beforeEach(() => {
    sessionStorage.clear();
    setActivePinia(createPinia());
  });

  const prompt = (w: VueWrapper) => w.get('[data-test="signed-out-prompt"]');
  const buttonNamed = (w: VueWrapper, name: string) => {
    const match = w.findAll('button').find((b) => b.text() === name);
    if (match === undefined) {
      throw new Error(`No button "${name}"`);
    }
    return match;
  };

  it('replaces the form with a message and a Sign in button, keeping the heading', () => {
    const w = mountForm();

    expect(w.get('h2').text()).toBe('New order');
    expect(w.find('#new-order-productName').exists()).toBe(false);
    expect(prompt(w).text()).toContain('Sign in to create orders or change their status.');
    expect(buttonNamed(w, 'Sign in').attributes('type')).toBe('button');
  });

  it('opens the sign-in form from the prompt and focuses Username', async () => {
    const w = mountForm();

    await buttonNamed(w, 'Sign in').trigger('click');
    await flushPromises();

    expect(w.find('[data-test="signed-out-prompt"]').exists()).toBe(false);
    expect(document.activeElement).toBe(w.get('#sign-in-username').element);
  });

  it('moves focus to the prompt\'s Sign in button after Cancel', async () => {
    const w = mountForm();
    await buttonNamed(w, 'Sign in').trigger('click');
    await flushPromises();

    await buttonNamed(w, 'Cancel').trigger('click');
    await flushPromises();

    expect(document.activeElement).toBe(buttonNamed(w, 'Sign in').element);
  });

  it('shows the form after signing in and focuses the heading, not a button', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ token: 'test-token', expiresAt: '2999-01-01T00:00:00.000Z' }),
    );
    const w = mountForm();
    await buttonNamed(w, 'Sign in').trigger('click');
    await flushPromises();
    await w.get('#sign-in-username').setValue('test-user');
    await w.get('#sign-in-password').setValue('test-password');

    await w.get('form').trigger('submit');
    await flushPromises();

    expect(w.find('#new-order-productName').exists()).toBe(true);
    expect(document.activeElement).toBe(w.get('h2').element);
  });

  it('focuses the signed-out message after signing out', async () => {
    storeTestSession();
    setActivePinia(createPinia());
    const w = mountForm();
    expect(w.find('#new-order-productName').exists()).toBe(true);

    useAuthStore().signOut();
    await flushPromises();

    expect(document.activeElement).toBe(prompt(w).element);
  });
});

describe('CreateOrderForm: session expiry', () => {
  it('on 401 signs out, announces it, focuses the prompt and leaves no stale error', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ error: { message: 'Invalid or expired token' } }, 401),
    );
    const w = mountForm();
    await fill(w, VALID);

    await submit(w);

    const auth = useAuthStore();
    expect(auth.isSignedIn).toBe(false);
    expect(auth.message).toBe(SESSION_EXPIRED_MESSAGE);
    expect(document.activeElement).toBe(w.get('[data-test="signed-out-prompt"]').element);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ token: 'test-token', expiresAt: '2999-01-01T00:00:00.000Z' }),
    );
    await auth.signIn('test-user', 'test-password');
    await flushPromises();

    expect(w.find('[role="alert"]').exists()).toBe(false);
  });
});
