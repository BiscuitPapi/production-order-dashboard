import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, makeOrder, makeOrders, makePage } from '../test/fixtures';
import OrderList from './OrderList.vue';

const fetchMock = vi.fn<typeof fetch>();

let wrapper: VueWrapper | undefined;

beforeEach(() => {
  setActivePinia(createPinia());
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

    expect(w.find('.message').text()).toBe('No orders yet');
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
    expect(String(fetchMock.mock.calls[1]?.[0])).toBe('/api/orders?limit=20&offset=0');
    expect(w.find('[role="alert"]').exists()).toBe(false);
    expect(w.findAll('tbody tr')).toHaveLength(3);
  });

  it('renders a semantic table with status text and machine-readable due dates', async () => {
    const orders = [
      makeOrder({ id: 7, productName: 'Gear housing', quantity: 12, status: 'In Progress', dueDate: '2026-12-31' }),
      makeOrder({ id: 9, productName: 'Drive shaft', quantity: 40, status: 'Completed', dueDate: '2027-01-05' }),
    ];
    fetchMock.mockResolvedValue(jsonResponse(makePage(orders, 2)));

    const w = await mountList();

    expect(w.get('caption').text()).toBe('Production orders');
    expect(w.findAll('th[scope="col"]').map((th) => th.text())).toEqual([
      'Order ID',
      'Product Name',
      'Quantity',
      'Status',
      'Due Date',
    ]);

    const cells = w.findAll('tbody tr')[0]?.findAll('td').map((td) => td.text());
    expect(cells).toEqual(['7', 'Gear housing', '12', 'In Progress', '31 Dec 2026']);
    expect(w.findAll('tbody tr')[1]?.text()).toContain('Completed');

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
    expect(liveRegion(w)).toBe('Loaded 20 of 46 orders');
  });

  it('disables Previous on the first page and moves forward with Next', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20), 46, 0)));
    const w = await mountList();

    expect(button(w, 'Previous').attributes('disabled')).toBeDefined();
    expect(button(w, 'Next').attributes('disabled')).toBeUndefined();

    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20, 21), 46, 20)));
    await button(w, 'Next').trigger('click');
    await flushPromises();

    expect(String(fetchMock.mock.calls[1]?.[0])).toBe('/api/orders?limit=20&offset=20');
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
