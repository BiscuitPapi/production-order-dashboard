import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import type { Priority } from '../types/order';
import PriorityBadge from './PriorityBadge.vue';

function render(priority: Priority | null) {
  return mount(PriorityBadge, { props: { priority } });
}

/** Text a sighted user sees (aria-hidden parts included, visually hidden parts left out). */
function visibleText(wrapper: ReturnType<typeof render>): string {
  const clone = wrapper.element.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('.visually-hidden').forEach((el) => el.remove());
  return (clone.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** Text a screen reader gets (aria-hidden parts left out). */
function spokenText(wrapper: ReturnType<typeof render>): string {
  const clone = wrapper.element.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('[aria-hidden="true"]').forEach((el) => el.remove());
  return (clone.textContent ?? '').replace(/\s+/g, ' ').trim();
}

describe('PriorityBadge', () => {
  it.each([
    [{ score: 77, level: 'High' } as const, 'High · 77', 'priority--high'],
    [{ score: 49, level: 'Medium' } as const, 'Medium · 49', 'priority--medium'],
    [{ score: 4, level: 'Low' } as const, 'Low · 4', 'priority--low'],
  ])('shows %o as text, not colour alone', (priority, shown, className) => {
    const wrapper = render(priority);

    expect(visibleText(wrapper)).toBe(shown);
    expect(spokenText(wrapper)).toBe(`${priority.level} priority, score ${priority.score}`);
    expect(wrapper.classes()).toContain(className);
  });

  it('shows a dash and says "No priority" for Completed orders', () => {
    const wrapper = render(null);

    expect(visibleText(wrapper)).toBe('—');
    expect(spokenText(wrapper)).toBe('No priority');
    expect(wrapper.find('.priority').exists()).toBe(false);
  });
});
