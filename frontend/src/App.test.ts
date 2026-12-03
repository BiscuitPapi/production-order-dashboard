import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App.vue';
import { jsonResponse, makeOrders, makePage, storeTestSession } from './test/fixtures';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('renders the heading, the create form above the list, and loads the list', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse(makePage(makeOrders(2), 2)),
    );
    vi.stubGlobal('fetch', fetchMock);
    storeTestSession();

    const wrapper = mount(App, { global: { plugins: [createPinia()] } });
    await flushPromises();

    expect(wrapper.findAll('h1').map((h) => h.text())).toEqual(['Production Order Dashboard']);
    expect(wrapper.find('header h1').exists()).toBe(true);
    expect(wrapper.findAll('main h2').map((h) => h.text())).toEqual(['New order', 'Orders']);
    expect(wrapper.find('main form').exists()).toBe(true);
    expect(wrapper.find('main table').exists()).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith('/api/orders?limit=20&offset=0&sort=due', expect.anything());
    wrapper.unmount();
  });
});
