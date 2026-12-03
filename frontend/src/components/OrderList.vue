<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue';
import { allowedTransitions } from '../domain/transitions';
import { useAuthStore } from '../stores/auth';
import { useOrdersStore } from '../stores/orders';
import { ORDER_SORTS, type Order, type OrderSort, type OrderStatus } from '../types/order';
import { formatDueDate } from '../utils/date';
import PriorityBadge from './PriorityBadge.vue';
import StatusBadge from './StatusBadge.vue';

const store = useOrdersStore();
const auth = useAuthStore();

const tableScroll = ref<HTMLElement | null>(null);
const previousButton = ref<HTMLButtonElement | null>(null);
const nextButton = ref<HTMLButtonElement | null>(null);

/** Button text for a move to each status. */
const ACTION_LABELS: Record<OrderStatus, string> = {
  'In Progress': 'Start',
  Completed: 'Complete',
  Pending: 'Back to Pending',
};

const isLoading = computed(() => store.loadState === 'loading');
const isFirstLoad = computed(
  () => store.orders.length === 0 && (store.loadState === 'idle' || isLoading.value),
);
const isEmpty = computed(() => store.loadState === 'success' && store.meta?.total === 0);
const hasRows = computed(() => store.orders.length > 0);
const total = computed(() => store.meta?.total ?? 0);

/** Text for the always-present live region, so changes are announced. */
const announcement = computed(() => {
  if (store.loadState === 'error') {
    // The role="alert" message announces errors.
    return '';
  }
  if (store.loadState !== 'success') {
    return 'Loading orders…';
  }
  if (store.notice?.kind === 'success') {
    return store.notice.text;
  }
  return isEmpty.value
    ? 'No orders yet'
    : `Loaded ${store.orders.length} of ${total.value} orders, sorted by ${SORT_LABELS[store.sort].toLowerCase()}`;
});

/** Option text for each sort; also used in the "Loaded …" announcement. */
const SORT_LABELS: Record<OrderSort, string> = {
  due: 'Due date',
  priority: 'Priority',
};

function isOrderSort(value: string): value is OrderSort {
  return (ORDER_SORTS as readonly string[]).includes(value);
}

/** Reloads page 1 with the new sort. Focus stays on the select. */
function onSortChange(event: Event): void {
  const { value } = event.target as HTMLSelectElement;
  if (isOrderSort(value)) {
    void store.setSort(value);
  }
}

function actionLabel(order: Order, target: OrderStatus): string {
  return `${ACTION_LABELS[target]} order ${order.id}: ${order.productName}`;
}

/**
 * After a status click, focus that row's status cell (tabindex="-1"), never the next
 * action button: Completed is final, so an accidental second Enter must not land on
 * "Complete". Tab from the status cell reaches the row's first button. If the row
 * left the page (after a 409 refresh), focus the table container instead. Status
 * buttons exist only while signed in.
 */
async function changeStatus(order: Order, target: OrderStatus): Promise<void> {
  await store.changeStatus(order.id, target);
  if (!auth.isSignedIn) {
    // A 401 signed out: the New order panel takes focus and the app bar announces it.
    return;
  }
  await nextTick();
  const statusCell = tableScroll.value?.querySelector<HTMLElement>(
    `tr[data-order-id="${order.id}"] [data-test="status-cell"]`,
  );
  (statusCell ?? tableScroll.value)?.focus();
}

function retry(): void {
  void store.fetchOrders();
}

/**
 * Previous/Next stay enabled while a page loads (aria-disabled plus this guard), so
 * the pressed button keeps focus. They are only truly disabled at the first or last
 * page. If the pressed button becomes disabled that way, focus moves to the other
 * paging button: it is next to the one just pressed and its action is reversible.
 * If both are disabled, focus goes to the table region. Focus the user moved
 * elsewhere during the load is left alone.
 */
async function goToPage(page: number, pressed: HTMLButtonElement | null): Promise<void> {
  if (isLoading.value) {
    return;
  }
  const pressedHadFocus = pressed !== null && document.activeElement === pressed;
  await store.fetchOrders(page);
  await nextTick();
  if (!pressedHadFocus || !pressed.disabled) {
    return;
  }
  const active = document.activeElement;
  if (active !== pressed && active !== null && active !== document.body) {
    return;
  }
  const other = pressed === previousButton.value ? nextButton.value : previousButton.value;
  (other && !other.disabled ? other : tableScroll.value)?.focus();
}

function goToPrevious(): void {
  void goToPage(store.currentPage - 1, previousButton.value);
}

function goToNext(): void {
  void goToPage(store.currentPage + 1, nextButton.value);
}

onMounted(() => {
  void store.fetchOrders(1);
});
</script>

<template>
  <section
    class="orders panel"
    aria-labelledby="orders-heading"
  >
    <div class="orders__header">
      <h2 id="orders-heading">
        Orders
      </h2>
      <div class="sort">
        <label for="orders-sort">Sort by</label>
        <select
          id="orders-sort"
          :value="store.sort"
          data-test="sort"
          @change="onSortChange"
        >
          <option
            v-for="option in ORDER_SORTS"
            :key="option"
            :value="option"
          >
            {{ SORT_LABELS[option] }}
          </option>
        </select>
      </div>
    </div>

    <p
      role="status"
      class="visually-hidden"
      data-test="live-region"
    >
      {{ announcement }}
    </p>

    <div
      v-if="store.loadState === 'error'"
      role="alert"
      class="message message--error"
    >
      <p>{{ store.errorMessage }}</p>
      <button
        type="button"
        class="btn btn-secondary"
        @click="retry"
      >
        Try again
      </button>
    </div>

    <p
      v-if="isFirstLoad"
      class="message"
    >
      Loading orders…
    </p>

    <div
      v-else-if="isEmpty"
      class="empty"
      data-test="empty-state"
    >
      <p class="empty__title">
        No orders yet
      </p>
      <p class="message">
        Create one with the New order form above.
      </p>
    </div>

    <div
      v-if="store.notice?.kind === 'error'"
      role="alert"
      class="message message--error"
      data-test="notice-alert"
    >
      <p>{{ store.notice.text }}</p>
    </div>

    <template v-if="hasRows">
      <div
        v-if="!auth.isSignedIn"
        class="sign-in-hint"
        data-test="orders-sign-in-hint"
      >
        <p>Sign in to change an order's status.</p>
        <button
          type="button"
          class="btn btn-secondary"
          @click="auth.openSignIn()"
        >
          Sign in
        </button>
      </div>

      <div
        ref="tableScroll"
        class="table-scroll"
        tabindex="0"
        role="region"
        aria-labelledby="orders-caption"
      >
        <table :aria-busy="isLoading ? 'true' : undefined">
          <caption
            id="orders-caption"
            class="visually-hidden"
          >
            Production orders
          </caption>
          <thead>
            <tr>
              <th scope="col">
                Order ID
              </th>
              <th scope="col">
                Product Name
              </th>
              <th
                scope="col"
                class="numeric"
              >
                Quantity
              </th>
              <th scope="col">
                Status
              </th>
              <th scope="col">
                Priority
              </th>
              <th scope="col">
                Due Date
              </th>
              <th
                v-if="auth.isSignedIn"
                scope="col"
              >
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="order in store.orders"
              :key="order.id"
              :data-order-id="order.id"
            >
              <td class="tabular">
                {{ order.id }}
              </td>
              <td>{{ order.productName }}</td>
              <td class="numeric tabular">
                {{ order.quantity }}
              </td>
              <td
                tabindex="-1"
                data-test="status-cell"
              >
                <StatusBadge :status="order.status" />
              </td>
              <td>
                <PriorityBadge :priority="order.priority" />
              </td>
              <td>
                <time
                  class="tabular"
                  :datetime="order.dueDate"
                >{{ formatDueDate(order.dueDate) }}</time>
              </td>
              <td v-if="auth.isSignedIn">
                <div
                  v-if="allowedTransitions(order.status).length > 0"
                  class="actions"
                >
                  <button
                    v-for="target in allowedTransitions(order.status)"
                    :key="target"
                    type="button"
                    class="btn btn-secondary"
                    :aria-label="actionLabel(order, target)"
                    :disabled="store.isSaving(order.id)"
                    @click="changeStatus(order, target)"
                  >
                    {{ ACTION_LABELS[target] }}
                  </button>
                </div>
                <template v-else>
                  <span
                    class="no-actions"
                    aria-hidden="true"
                  >—</span>
                  <span class="visually-hidden">No actions</span>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <nav
        class="pagination"
        aria-label="Pagination"
      >
        <p
          class="pagination__range tabular"
          data-test="range"
        >
          Showing {{ store.rangeStart }}–{{ store.rangeEnd }} of {{ total }}
        </p>
        <div class="pagination__buttons">
          <button
            ref="previousButton"
            type="button"
            class="btn btn-secondary"
            :disabled="!store.hasPrevious"
            :aria-disabled="isLoading ? 'true' : undefined"
            @click="goToPrevious"
          >
            Previous
          </button>
          <button
            ref="nextButton"
            type="button"
            class="btn btn-secondary"
            :disabled="!store.hasNext"
            :aria-disabled="isLoading ? 'true' : undefined"
            @click="goToNext"
          >
            Next
          </button>
        </div>
      </nav>
    </template>
  </section>
</template>

<style scoped>
.orders {
  display: grid;
  gap: var(--space-4);
  min-width: 0;
}

.orders__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.sort {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.sort label {
  font-weight: 600;
}

.sort select {
  min-height: var(--control-height);
  padding: var(--space-2) var(--space-6) var(--space-2) var(--space-3);
  background-color: var(--color-surface);
  border: 1px solid var(--color-border-control);
  border-radius: var(--radius-control);
  cursor: pointer;
}

.sort select:hover {
  border-color: var(--color-text-muted);
}

.message {
  color: var(--color-text-muted);
}

.sign-in-hint {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  color: var(--color-text-muted);
}

.empty {
  display: grid;
  gap: var(--space-1);
  justify-items: center;
  padding: var(--space-6) var(--space-4);
  border: 1px dashed var(--color-border-control);
  border-radius: var(--radius-control);
  text-align: center;
}

.empty__title {
  font-weight: 600;
}

.message--error {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-danger-border);
  border-radius: var(--radius-control);
  color: var(--color-danger-text);
  background: var(--color-danger-bg);
  font-weight: 600;
}

.table-scroll {
  /* Containing block for visually hidden text in the table, so it cannot widen the page. */
  position: relative;
  max-width: 100%;
  overflow-x: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  padding: var(--space-2) var(--space-4);
  text-align: left;
  vertical-align: middle;
  white-space: nowrap;
}

th {
  background: var(--color-surface-sunken);
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-text-muted);
}

tbody tr {
  transition: background-color var(--transition-fast);
}

tbody tr:hover {
  background: var(--color-row-hover);
}

td {
  height: calc(var(--control-height) + var(--space-3));
  border-top: 1px solid var(--color-border);
}

.numeric {
  text-align: right;
}

.actions {
  display: flex;
  gap: var(--space-2);
}

.no-actions {
  color: var(--color-text-muted);
}

.pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.pagination__range {
  color: var(--color-text-muted);
}

.pagination__buttons {
  display: flex;
  gap: var(--space-2);
}

/* Narrow screens: range on its own line, buttons share the row. */
@media (max-width: 479px) {
  .pagination__range {
    flex-basis: 100%;
  }

  .pagination__buttons {
    flex: 1;
  }

  .pagination__buttons .btn {
    flex: 1;
  }
}
</style>
