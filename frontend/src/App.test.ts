import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import App from './App.vue';

describe('App', () => {
  it('renders the page heading inside main', () => {
    const wrapper = mount(App);

    expect(wrapper.find('main h1').text()).toBe('Production Order Dashboard');
  });
});
