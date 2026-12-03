import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrderStatus } from '../types/order';
import { jsonResponse, makeOrder, makeOrders, makePage, storeTestSession } from '../test/fixtures';
import { SESSION_EXPIRED_MESSAGE, useAuthStore } from '../stores/auth';
import OrderList from './OrderList.vue';

const fetchMock = vi.fn<typeof fetch>();

let wrapper: VueWrapper | undefined;

beforeEach(() => {
  setActivePinia(createPinia());
  // Signed in: status buttons only show for a signed-in user.
  storeTestSession();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

async function mountList(): Promise<VueWrapper> {
  wrapper = mount(OrderList);
  await flushPromises();
  return wrapper;
}

function liveRegion(w: VueWrapper): string {
  return w.get('[role="status"]').text();
}

function button(w: VueWrapper, label: string) {
  const match = w.findAll('button').find((b) => b.text() === label);
  if (match === undefined) {
    throw new Error(`No button "${label}"`);
  }
  return match;
}

describe('OrderList', () => {
  it('shows a loading message while the first page loads', async () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => undefined));

    const w = await mountList();

    expect(w.text()).toContain('Loading orders…');
    expect(liveRegion(w)).toBe('Loading orders…');
    expect(w.find('table').exists()).toBe(false);
  });

  it('shows the empty state when there are no orders', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage([], 0)));

    const w = await mountList();

    const empty = w.get('[data-test="empty-state"]');
    expect(empty.findAll('p').map((p) => p.text())).toEqual([
      'No orders yet',
      'Create one with the New order form above.',
    ]);
    expect(liveRegion(w)).toBe('No orders yet');
    expect(w.find('table').exists()).toBe(false);
  });

  it('shows an alert with a Try again button that refetches', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const w = await mountList();

    const alert = w.get('[role="alert"]');
    expect(alert.text()).toContain("Can't reach the server");
    expect(liveRegion(w)).toBe('');

    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(makeOrders(3), 3)));
    await button(w, 'Try again').trigger('click');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1]?.[0])).toBe('/api/orders?limit=20&offset=0&sort=due');
    expect(w.find('[role="alert"]').exists()).toBe(false);
    expect(w.findAll('tbody tr')).toHaveLength(3);
  });

  it('renders a semantic table with status text and machine-readable due dates', async () => {
    const orders = [
      makeOrder({
        id: 7,
        productName: 'Gear housing',
        quantity: 12,
        status: 'In Progress',
        dueDate: '2026-12-31',
        priority: { score: 77, level: 'High' },
      }),
      makeOrder({
        id: 9,
        productName: 'Drive shaft',
        quantity: 40,
        status: 'Completed',
        dueDate: '2027-01-05',
        priority: null,
      }),
    ];
    fetchMock.mockResolvedValue(jsonResponse(makePage(orders, 2)));

    const w = await mountList();

    expect(w.get('caption').text()).toBe('Production orders');
    expect(w.findAll('th[scope="col"]').map((th) => th.text())).toEqual([
      'Order ID',
      'Product Name',
      'Quantity',
      'Status',
      'Priority',
      'Due Date',
      'Actions',
    ]);

    const cells = w.findAll('tbody tr')[0]?.findAll('td').map((td) => td.text());
    expect(cells?.slice(0, 4)).toEqual(['7', 'Gear housing', '12', 'In Progress']);
    expect(cells?.[5]).toBe('31 Dec 2026');
    expect(w.findAll('tbody tr')[1]?.text()).toContain('Completed');

    const priorities = w.findAll('[data-test="priority"]');
    expect(priorities[0]?.get('[aria-hidden="true"]').text().replace(/\s+/g, ' ')).toBe('High · 77');
    expect(priorities[0]?.get('.visually-hidden').text()).toBe('High priority, score 77');
    expect(priorities[1]?.get('.visually-hidden').text()).toBe('No priority');

    const time = w.get('tbody time');
    expect(time.attributes('datetime')).toBe('2026-12-31');
    expect(time.text()).toBe('31 Dec 2026');
  });

  it('puts the table in a focusable, labelled scroll container', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage(makeOrders(1), 1)));

    const w = await mountList();

    const container = w.get('.table-scroll');
    expect(container.attributes('tabindex')).toBe('0');
    expect(container.attributes('role')).toBe('region');
    expect(container.attributes('aria-labelledby')).toBe('orders-caption');
  });

  it('shows the range and announces how many orders loaded', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage(makeOrders(20), 46)));

    const w = await mountList();

    expect(w.get('[data-test="range"]').text()).toBe('Showing 1–20 of 46');
    expect(liveRegion(w)).toBe('Loaded 20 of 46 orders, sorted by due date');
  });

  it('disables Previous on the first page and moves forward with Next', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20), 46, 0)));
    const w = await mountList();

    expect(button(w, 'Previous').attributes('disabled')).toBeDefined();
    expect(button(w, 'Next').attributes('disabled')).toBeUndefined();

    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20, 21), 46, 20)));
    await button(w, 'Next').trigger('click');
    await flushPromises();

    expect(String(fetchMock.mock.calls[1]?.[0])).toBe('/api/orders?limit=20&offset=20&sort=due');
    expect(w.get('[data-test="range"]').text()).toBe('Showing 21–40 of 46');
    expect(button(w, 'Previous').attributes('disabled')).toBeUndefined();
  });

  it('disables Next on the last page', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20), 46, 0)))
      .mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20, 21), 46, 20)))
      .mockResolvedValueOnce(jsonResponse(makePage(makeOrders(6, 41), 46, 40)));
    const w = await mountList();

    await button(w, 'Next').trigger('click');
    await flushPromises();
    await button(w, 'Next').trigger('click');
    await flushPromises();

    expect(w.get('[data-test="range"]').text()).toBe('Showing 41–46 of 46');
    expect(button(w, 'Next').attributes('disabled')).toBeDefined();
    expect(button(w, 'Previous').attributes('disabled')).toBeUndefined();
  });

  it('disables both buttons when all orders fit on one page', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage(makeOrders(6), 6)));

    const w = await mountList();

    expect(button(w, 'Previous').attributes('disabled')).toBeDefined();
    expect(button(w, 'Next').attributes('disabled')).toBeDefined();
  });

  it('keeps the rows and shows the alert when a later page fails', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20), 46, 0)))
      .mockResolvedValueOnce(jsonResponse({ error: { message: 'Internal server error' } }, 500));
    const w = await mountList();

    await button(w, 'Next').trigger('click');
    await flushPromises();

    expect(w.get('[role="alert"]').text()).toContain('Internal server error');
    expect(w.findAll('tbody tr')).toHaveLength(20);
    expect(w.get('[data-test="range"]').text()).toBe('Showing 1–20 of 46');
  });
});

describe('OrderList sort control', () => {
  const sortSelect = (w: VueWrapper) => w.get<HTMLSelectElement>('select[data-test="sort"]');

  it('has a visible "Sort by" label and two options, due date first', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage(makeOrders(2), 2)));
    const w = await mountList();

    const select = sortSelect(w);
    expect(w.get(`label[for="${select.attributes('id')}"]`).text()).toBe('Sort by');
    expect(select.findAll('option').map((o) => [o.attributes('value'), o.text()])).toEqual([
      ['due', 'Due date'],
      ['priority', 'Priority'],
    ]);
    expect(select.element.value).toBe('due');
  });

  it('reloads page 1 sorted by priority and announces it', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20), 46, 0)))
      .mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20, 21), 46, 20)));
    const w = await mountList();
    await button(w, 'Next').trigger('click');
    await flushPromises();

    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20), 46, 0)));
    await sortSelect(w).setValue('priority');
    await flushPromises();

    expect(String(fetchMock.mock.calls[2]?.[0])).toBe('/api/orders?limit=20&offset=0&sort=priority');
    expect(w.get('[data-test="range"]').text()).toBe('Showing 1–20 of 46');
    expect(liveRegion(w)).toBe('Loaded 20 of 46 orders, sorted by priority');
    expect(sortSelect(w).element.value).toBe('priority');
  });

  it('keeps the sort when paging', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage(makeOrders(20), 46, 0)));
    const w = await mountList();
    await sortSelect(w).setValue('priority');
    await flushPromises();

    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20, 21), 46, 20)));
    await button(w, 'Next').trigger('click');
    await flushPromises();

    expect(String(fetchMock.mock.calls.at(-1)?.[0])).toBe(
      '/api/orders?limit=20&offset=20&sort=priority',
    );
    expect(liveRegion(w)).toBe('Loaded 20 of 46 orders, sorted by priority');
  });

  it('keeps focus on the select after a change', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage(makeOrders(2), 2)));
    wrapper = mount(OrderList, { attachTo: document.body });
    await flushPromises();

    const select = sortSelect(wrapper);
    select.element.focus();
    await select.setValue('priority');
    await flushPromises();

    expect(document.activeElement).toBe(select.element);
  });
});

describe('OrderList pagination focus', () => {
  // Pages of 20: 46 orders make 3 pages.
  const firstPage = () => jsonResponse(makePage(makeOrders(20), 46, 0));
  const secondPage = () => jsonResponse(makePage(makeOrders(20, 21), 46, 20));
  const lastPage = () => jsonResponse(makePage(makeOrders(6, 41), 46, 40));

  async function mountAttached(): Promise<VueWrapper> {
    wrapper = mount(OrderList, { attachTo: document.body });
    await flushPromises();
    return wrapper;
  }

  async function press(w: VueWrapper, label: string): Promise<void> {
    const target = button(w, label);
    (target.element as HTMLButtonElement).focus();
    await target.trigger('click');
    await flushPromises();
  }

  it('keeps the pressed button focusable and marked busy while the page loads', async () => {
    let resolvePage: (response: Response) => void = () => undefined;
    fetchMock
      .mockResolvedValueOnce(firstPage())
      .mockReturnValueOnce(new Promise<Response>((resolve) => (resolvePage = resolve)));
    const w = await mountAttached();

    const next = button(w, 'Next');
    (next.element as HTMLButtonElement).focus();
    await next.trigger('click');

    expect(next.attributes('disabled')).toBeUndefined();
    expect(next.attributes('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(next.element);

    // A second press while loading does nothing.
    await next.trigger('click');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    resolvePage(secondPage());
    await flushPromises();
    expect(next.attributes('aria-disabled')).toBeUndefined();
    expect(document.activeElement).toBe(next.element);
  });

  it('moves focus to Previous when Next reaches the last page', async () => {
    fetchMock
      .mockResolvedValueOnce(firstPage())
      .mockResolvedValueOnce(secondPage())
      .mockResolvedValueOnce(lastPage());
    const w = await mountAttached();

    await press(w, 'Next');
    expect(document.activeElement).toBe(button(w, 'Next').element);

    await press(w, 'Next');
    expect(button(w, 'Next').attributes('disabled')).toBeDefined();
    expect(document.activeElement).toBe(button(w, 'Previous').element);
    expect(document.activeElement).not.toBe(document.body);
  });

  it('moves focus to Next when Previous reaches the first page', async () => {
    fetchMock.mockResolvedValueOnce(firstPage()).mockResolvedValueOnce(secondPage());
    const w = await mountAttached();
    await press(w, 'Next');

    fetchMock.mockResolvedValueOnce(firstPage());
    await press(w, 'Previous');

    expect(button(w, 'Previous').attributes('disabled')).toBeDefined();
    expect(document.activeElement).toBe(button(w, 'Next').element);
  });

  it('focuses the table region when both buttons end up disabled', async () => {
    // The total shrank to one page while the user was on page 2.
    fetchMock
      .mockResolvedValueOnce(firstPage())
      .mockResolvedValueOnce(jsonResponse(makePage(makeOrders(5, 21), 25, 20)));
    const w = await mountAttached();
    await press(w, 'Next');

    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(makeOrders(5), 5, 0)));
    await press(w, 'Previous');

    expect(button(w, 'Previous').attributes('disabled')).toBeDefined();
    expect(button(w, 'Next').attributes('disabled')).toBeDefined();
    expect(document.activeElement).toBe(w.get('.table-scroll').element);
  });

  it('leaves focus alone if the user moved it during the load', async () => {
    let resolvePage: (response: Response) => void = () => undefined;
    fetchMock
      .mockResolvedValueOnce(firstPage())
      .mockResolvedValueOnce(secondPage())
      .mockReturnValueOnce(new Promise<Response>((resolve) => (resolvePage = resolve)));
    const w = await mountAttached();
    await press(w, 'Next');

    const next = button(w, 'Next');
    (next.element as HTMLButtonElement).focus();
    await next.trigger('click');
    const region = w.get('.table-scroll').element as HTMLElement;
    region.focus();

    resolvePage(lastPage());
    await flushPromises();
    expect(document.activeElement).toBe(region);
  });
});

describe('OrderList status buttons', () => {
  const pending = makeOrder({ id: 4, productName: 'Conveyor drive shaft', status: 'Pending' });
  const inProgress = makeOrder({ id: 5, productName: 'Hydraulic pump housing', status: 'In Progress' });
  const completed = makeOrder({
    id: 6,
    productName: 'Valve body',
    status: 'Completed',
    priority: null,
  });
  const rows = [pending, inProgress, completed];

  async function mountWithRows(): Promise<VueWrapper> {
    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(rows, 3)));
    wrapper = mount(OrderList, { attachTo: document.body });
    await flushPromises();
    return wrapper;
  }

  const row = (w: VueWrapper, id: number) => w.get(`tr[data-order-id="${id}"]`);
  const statusCell = (w: VueWrapper, id: number) => row(w, id).get('[data-test="status-cell"]');
  const rowButtons = (w: VueWrapper, id: number) =>
    row(w, id)
      .findAll('button')
      .map((b) => [b.text(), b.attributes('aria-label')]);

  /** The element that Tab moves to from `from`, in DOM order (jsdom has no Tab navigation). */
  function nextTabStop(from: Element): Element | undefined {
    const tabbable = Array.from(
      document.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      ),
    );
    return tabbable.find(
      (el) => (from.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    );
  }

  function patchCall(call: number) {
    const [url, init] = fetchMock.mock.calls[call] ?? [];
    return { url, method: init?.method, body: JSON.parse(String(init?.body)) as unknown };
  }

  it('offers only the allowed moves, with names that include the order', async () => {
    const w = await mountWithRows();

    expect(rowButtons(w, 4)).toEqual([['Start', 'Start order 4: Conveyor drive shaft']]);
    expect(rowButtons(w, 5)).toEqual([
      ['Complete', 'Complete order 5: Hydraulic pump housing'],
      ['Back to Pending', 'Back to Pending order 5: Hydraulic pump housing'],
    ]);
  });

  it('shows no buttons for Completed orders, with a visually hidden "No actions"', async () => {
    const w = await mountWithRows();

    expect(row(w, 6).findAll('button')).toHaveLength(0);
    const actionsCell = row(w, 6).findAll('td')[6];
    expect(actionsCell?.get('[aria-hidden="true"]').text()).toBe('—');
    expect(actionsCell?.get('.visually-hidden').text()).toBe('No actions');
  });

  it('sends the PATCH, updates the row, announces it and focuses the status cell', async () => {
    const w = await mountWithRows();
    fetchMock.mockResolvedValueOnce(jsonResponse({ ...pending, status: 'In Progress' }));

    await row(w, 4).get('button').trigger('click');
    await flushPromises();

    expect(patchCall(1)).toEqual({ url: '/api/orders/4', method: 'PATCH', body: { status: 'In Progress' } });
    expect(statusCell(w, 4).text()).toBe('In Progress');
    expect(w.get('[data-test="live-region"]').text()).toBe('Order 4 is now In Progress');
    expect(document.activeElement).toBe(statusCell(w, 4).element);
    expect(statusCell(w, 4).attributes('tabindex')).toBe('-1');
  });

  it('after Start, Tab from the status cell reaches the row\'s first button', async () => {
    const w = await mountWithRows();
    fetchMock.mockResolvedValueOnce(jsonResponse({ ...pending, status: 'In Progress' }));

    await row(w, 4).get('button').trigger('click');
    await flushPromises();

    expect(document.activeElement).toBe(statusCell(w, 4).element);
    expect(nextTabStop(statusCell(w, 4).element)).toBe(row(w, 4).get('button').element);
    expect(row(w, 4).get('button').text()).toBe('Complete');
  });

  it.each<[string, OrderStatus]>([
    ['Complete', 'Completed'],
    ['Back to Pending', 'Pending'],
  ])('after %s, focus goes to the status cell', async (label, target) => {
    const w = await mountWithRows();
    fetchMock.mockResolvedValueOnce(jsonResponse({ ...inProgress, status: target }));

    const button = row(w, 5).findAll('button').find((b) => b.text() === label);
    await button?.trigger('click');
    await flushPromises();

    expect(patchCall(1).body).toEqual({ status: target });
    expect(document.activeElement).toBe(statusCell(w, 5).element);
    expect(w.get('[data-test="live-region"]').text()).toBe(`Order 5 is now ${target}`);
  });

  it('removes the buttons after Complete', async () => {
    const w = await mountWithRows();
    fetchMock.mockResolvedValueOnce(jsonResponse({ ...inProgress, status: 'Completed' }));

    await row(w, 5).get('button').trigger('click');
    await flushPromises();

    expect(row(w, 5).findAll('button')).toHaveLength(0);
  });

  it("disables only that row's buttons while it is saving", async () => {
    const w = await mountWithRows();
    let resolvePatch: (response: Response) => void = () => undefined;
    fetchMock.mockReturnValueOnce(new Promise<Response>((resolve) => (resolvePatch = resolve)));

    await row(w, 5).get('button').trigger('click');

    expect(row(w, 5).findAll('button').every((b) => b.attributes('disabled') !== undefined)).toBe(true);
    expect(row(w, 4).get('button').attributes('disabled')).toBeUndefined();

    resolvePatch(jsonResponse({ ...inProgress, status: 'Completed' }));
    await flushPromises();
  });

  it('on 409 shows a readable alert, refreshes the page and focuses the status cell', async () => {
    const w = await mountWithRows();
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ error: { message: 'Cannot change status from Completed to In Progress' } }, 409),
      )
      .mockResolvedValueOnce(
        jsonResponse(makePage([{ ...pending, status: 'Completed' }, inProgress, completed], 3)),
      );

    await row(w, 4).get('button').trigger('click');
    await flushPromises();

    expect(w.get('[role="alert"]').text()).toBe(
      'Order 4 was not changed: Cannot change status from Completed to In Progress. The list has been refreshed.',
    );
    expect(String(fetchMock.mock.calls[2]?.[0])).toBe('/api/orders?limit=20&offset=0&sort=due');
    expect(statusCell(w, 4).text()).toBe('Completed');
    expect(row(w, 4).findAll('button')).toHaveLength(0);
    expect(document.activeElement).toBe(statusCell(w, 4).element);
  });

  it('on 409, focuses the table container if the row is no longer on the page', async () => {
    const w = await mountWithRows();
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ error: { message: 'Cannot change status' } }, 409))
      .mockResolvedValueOnce(jsonResponse(makePage([inProgress, completed], 2)));

    await row(w, 4).get('button').trigger('click');
    await flushPromises();

    expect(w.find('tr[data-order-id="4"]').exists()).toBe(false);
    expect(document.activeElement).toBe(w.get('.table-scroll').element);
  });
});

describe('OrderList: signed out', () => {
  beforeEach(() => {
    sessionStorage.clear();
    setActivePinia(createPinia());
  });

  it('hides the Actions column and shows one sign-in hint instead', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage(makeOrders(2), 2)));

    const w = await mountList();

    expect(w.findAll('th').map((th) => th.text())).not.toContain('Actions');
    expect(w.findAll('tbody tr')[0]?.findAll('td')).toHaveLength(6);
    expect(w.findAll('tbody button')).toHaveLength(0);
    expect(w.get('[data-test="orders-sign-in-hint"]').text()).toContain(
      "Sign in to change an order's status.",
    );
  });

  it('opens the sign-in form from the hint', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage(makeOrders(1), 1)));
    const w = await mountList();

    await button(w, 'Sign in').trigger('click');

    expect(useAuthStore().signInOpen).toBe(true);
  });

  it('shows no hint while signed in', async () => {
    storeTestSession();
    setActivePinia(createPinia());
    fetchMock.mockResolvedValue(jsonResponse(makePage(makeOrders(1), 1)));

    const w = await mountList();

    expect(w.find('[data-test="orders-sign-in-hint"]').exists()).toBe(false);
    expect(w.findAll('th').map((th) => th.text())).toContain('Actions');
  });
});

describe('OrderList: session expiry', () => {
  it('on 401 from a status change signs out, hides the buttons and does not refocus the row', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(makePage([makeOrder({ id: 4, productName: 'Shaft' })], 1)))
      .mockResolvedValueOnce(jsonResponse({ error: { message: 'Invalid or expired token' } }, 401));
    wrapper = mount(OrderList, { attachTo: document.body });
    await flushPromises();
    const start = button(wrapper, 'Start');
    (start.element as HTMLButtonElement).focus();

    await start.trigger('click');
    await flushPromises();

    expect(useAuthStore().isSignedIn).toBe(false);
    expect(useAuthStore().message).toBe(SESSION_EXPIRED_MESSAGE);
    expect(wrapper.findAll('tbody button')).toHaveLength(0);
    expect(document.activeElement).not.toBe(
      wrapper.find('[data-test="status-cell"]').element,
    );
    expect(wrapper.find('[data-test="notice-alert"]').exists()).toBe(false);
  });
});
