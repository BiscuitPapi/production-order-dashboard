import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App.vue';
import { jsonResponse, makeOrders, makePage } from './test/fixtures';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('renders the heading and loads the order list', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse(makePage(makeOrders(2), 2)),
    );
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(App, { global: { plugins: [createPinia()] } });
    await flushPromises();

    expect(wrapper.find('main h1').text()).toBe('Production Order Dashboard');
    expect(wrapper.find('main table').exists()).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith('/api/orders?limit=20&offset=0', expect.anything());
    wrapper.unmount();
  });
});
