import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import axe from 'axe-core';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import indexHtml from '../index.html?raw';
import App from './App.vue';
import { jsonResponse, makeOrder, makePage, storeTestSession } from './test/fixtures';

/*
 * Automated accessibility checks with axe-core, on the whole app in each main
 * state, plus cheap structure checks. Colour contrast is off here because jsdom
 * cannot compute rendered colours; src/styles/contrast.test.ts covers it.
 */

const fetchMock = vi.fn<typeof fetch>();
let wrapper: VueWrapper | undefined;

const page = new DOMParser().parseFromString(indexHtml, 'text/html');

const ROWS = [
  makeOrder({
    id: 1,
    productName: 'Valve body',
    status: 'Completed',
    dueDate: '2026-12-10',
    priority: null,
  }),
  makeOrder({
    id: 2,
    productName: 'Pump housing',
    status: 'In Progress',
    dueDate: '2026-12-11',
    priority: { score: 77, level: 'High' },
  }),
  makeOrder({
    id: 3,
    productName: 'Gearbox cover',
    status: 'Pending',
    dueDate: '2026-12-12',
    priority: { score: 49, level: 'Medium' },
  }),
  makeOrder({
    id: 4,
    productName: 'Pipe fitting',
    status: 'Pending',
    dueDate: '2027-02-01',
    priority: { score: 30, level: 'Low' },
  }),
];

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  // Signed in unless a test says otherwise, so the form and status buttons show.
  storeTestSession();
  // Give the test document the real page's language and title.
  document.documentElement.lang = page.documentElement.lang;
  document.title = page.title;
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

async function mountApp(): Promise<VueWrapper> {
  const root = document.createElement('div');
  root.id = 'app';
  document.body.append(root);
  wrapper = mount(App, { attachTo: root, global: { plugins: [createPinia()] } });
  await flushPromises();
  return wrapper;
}

/** Runs axe on the whole document and returns serious and critical violations. */
async function seriousViolations(): Promise<string[]> {
  const results = await axe.run(document, {
    rules: { 'color-contrast': { enabled: false } },
  });
  return results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.id}: ${violation.help} (${violation.nodes.length} nodes)`);
}

/** All violations of any impact, for the stricter checks below. */
async function allViolations(): Promise<string[]> {
  const results = await axe.run(document, {
    rules: { 'color-contrast': { enabled: false } },
  });
  return results.violations.map((violation) => `${violation.impact ?? 'unknown'} ${violation.id}`);
}

describe('axe: no serious or critical violations', () => {
  it('with orders in every status and priority level', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage(ROWS, 4)));
    await mountApp();

    expect(await seriousViolations()).toEqual([]);
  });

  it('with no orders (empty state)', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage([], 0)));
    await mountApp();

    expect(await seriousViolations()).toEqual([]);
  });

  it('when the list fails to load (error state)', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: { message: 'Internal server error' } }, 500));
    await mountApp();

    expect(document.querySelector('[role="alert"]')).not.toBeNull();
    expect(await seriousViolations()).toEqual([]);
  });

  it('with field errors in the form', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage(ROWS, 4)));
    const w = await mountApp();

    await w.get('form').trigger('submit');
    await flushPromises();

    expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(3);
    expect(await seriousViolations()).toEqual([]);
  });

  it('sorted by priority', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage(ROWS, 4)));
    const w = await mountApp();

    await w.get('select').setValue('priority');
    await flushPromises();

    expect(await seriousViolations()).toEqual([]);
  });

  it('signed out (sign-in prompt and hint, no status buttons)', async () => {
    sessionStorage.clear();
    fetchMock.mockResolvedValue(jsonResponse(makePage(ROWS, 4)));
    await mountApp();

    expect(document.querySelector('[data-test="signed-out-prompt"]')).not.toBeNull();
    expect(await allViolations()).toEqual([]);
  });

  it('with the sign-in form showing field errors', async () => {
    sessionStorage.clear();
    fetchMock.mockResolvedValue(jsonResponse(makePage(ROWS, 4)));
    const w = await mountApp();
    await w.get('[data-test="signed-out-prompt"] button').trigger('click');
    await flushPromises();

    await w.get('form').trigger('submit');
    await flushPromises();

    expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(2);
    expect(await allViolations()).toEqual([]);
  });

  it('after a failed sign-in (alert linked to the fields)', async () => {
    sessionStorage.clear();
    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(ROWS, 4)));
    const w = await mountApp();
    await w.get('[data-test="signed-out-prompt"] button').trigger('click');
    await flushPromises();
    await w.get('#sign-in-username').setValue('test-user');
    await w.get('#sign-in-password').setValue('wrong');
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ error: { message: 'Invalid username or password' } }, 401),
    );

    await w.get('form').trigger('submit');
    await flushPromises();

    expect(document.querySelector('[role="alert"]')?.textContent?.trim()).toBe(
      'Invalid username or password',
    );
    expect(await allViolations()).toEqual([]);
  });

  it('with orders: no violations of any impact', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage(ROWS, 4)));
    await mountApp();

    expect(await allViolations()).toEqual([]);
  });
});

describe('page structure', () => {
  it('index.html sets the language and a meaningful title', () => {
    expect(page.documentElement.lang).toBe('en');
    expect(page.title).toBe('Production Order Dashboard');
    expect(page.querySelector('meta[name="viewport"]')?.getAttribute('content')).toContain(
      'width=device-width',
    );
  });

  it('has one h1, an h2 for the form and the list, and the landmarks', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage(ROWS, 4)));
    await mountApp();

    expect([...document.querySelectorAll('h1')].map((h) => h.textContent?.trim())).toEqual([
      'Production Order Dashboard',
    ]);
    expect([...document.querySelectorAll('h2')].map((h) => h.textContent?.trim())).toEqual([
      'New order',
      'Orders',
    ]);
    expect(document.querySelectorAll('header')).toHaveLength(1);
    expect(document.querySelectorAll('main')).toHaveLength(1);
    expect(document.querySelector('nav')?.getAttribute('aria-label')).toBe('Pagination');
  });

  it('gives every input a visible label', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage(ROWS, 4)));
    await mountApp();

    const inputs = [...document.querySelectorAll('input')];
    expect(inputs).toHaveLength(3);
    for (const input of inputs) {
      const label = document.querySelector(`label[for="${input.id}"]`);
      expect(label?.textContent?.trim(), `label for #${input.id}`).toBeTruthy();
      expect(label?.classList.contains('visually-hidden')).toBe(false);
    }
  });

  it('gives the sign-in inputs visible labels', async () => {
    sessionStorage.clear();
    fetchMock.mockResolvedValue(jsonResponse(makePage(ROWS, 4)));
    const w = await mountApp();
    await w.get('[data-test="signed-out-prompt"] button').trigger('click');
    await flushPromises();

    const inputs = [...document.querySelectorAll('input')];
    expect(inputs.map((input) => input.id)).toEqual(['sign-in-username', 'sign-in-password']);
    for (const input of inputs) {
      const label = document.querySelector(`label[for="${input.id}"]`);
      expect(label?.textContent?.trim(), `label for #${input.id}`).toBeTruthy();
      expect(label?.classList.contains('visually-hidden')).toBe(false);
    }
  });

  it('labels the sort control', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage(ROWS, 4)));
    await mountApp();

    const select = document.querySelector('select');
    expect(document.querySelector(`label[for="${select?.id}"]`)?.textContent?.trim()).toBe(
      'Sort by',
    );
  });

  it('makes the scrollable table region focusable and named', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage(ROWS, 4)));
    await mountApp();

    const region = document.querySelector('.table-scroll');
    expect(region?.getAttribute('tabindex')).toBe('0');
    expect(region?.getAttribute('role')).toBe('region');
    const labelId = region?.getAttribute('aria-labelledby');
    expect(labelId && document.getElementById(labelId)?.textContent?.trim()).toBe(
      'Production orders',
    );
  });
});
