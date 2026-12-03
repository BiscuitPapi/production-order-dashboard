<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useOrdersStore } from '../stores/orders';
import { formatDueDate } from '../utils/date';
import StatusBadge from './StatusBadge.vue';

const store = useOrdersStore();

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
  return isEmpty.value
    ? 'No orders yet'
    : `Loaded ${store.orders.length} of ${total.value} orders`;
});

function retry(): void {
  void store.fetchOrders();
}

function goToPrevious(): void {
  void store.fetchOrders(store.currentPage - 1);
}

function goToNext(): void {
  void store.fetchOrders(store.currentPage + 1);
}

onMounted(() => {
  void store.fetchOrders(1);
});
</script>

<template>
  <section
    class="orders"
    aria-labelledby="orders-heading"
  >
    <h2 id="orders-heading">
      Orders
    </h2>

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

    <p
      v-else-if="isEmpty"
      class="message"
    >
      No orders yet
    </p>

    <template v-if="hasRows">
      <div
        class="table-scroll"
        tabindex="0"
        role="region"
        aria-labelledby="orders-caption"
      >
        <table :aria-busy="isLoading ? 'true' : undefined">
          <caption id="orders-caption">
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
                Due Date
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="order in store.orders"
              :key="order.id"
            >
              <td>{{ order.id }}</td>
              <td>{{ order.productName }}</td>
              <td class="numeric">
                {{ order.quantity }}
              </td>
              <td><StatusBadge :status="order.status" /></td>
              <td>
                <time :datetime="order.dueDate">{{ formatDueDate(order.dueDate) }}</time>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <nav
        class="pagination"
        aria-label="Pagination"
      >
        <p data-test="range">
          Showing {{ store.rangeStart }}–{{ store.rangeEnd }} of {{ total }}
        </p>
        <div class="pagination__buttons">
          <button
            type="button"
            :disabled="!store.hasPrevious || isLoading"
            @click="goToPrevious"
          >
            Previous
          </button>
          <button
            type="button"
            :disabled="!store.hasNext || isLoading"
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
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}

.message {
  margin: 1rem 0;
}

.message--error {
  padding: 0.75rem 1rem;
  border: 1px solid #a4161a;
  border-radius: 4px;
  color: #7a0e12;
  background: #fdecec;
}

.message--error p {
  margin: 0 0 0.5rem;
}

.table-scroll {
  max-width: 100%;
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
}

caption {
  text-align: left;
  font-weight: 600;
  padding-bottom: 0.5rem;
}

th,
td {
  padding: 0.5rem 0.75rem;
  border-bottom: 1px solid #d0d4d9;
  text-align: left;
  white-space: nowrap;
}

.numeric {
  text-align: right;
}

.pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.pagination p {
  margin: 0;
}

.pagination__buttons {
  display: flex;
  gap: 0.5rem;
}

button {
  padding: 0.375rem 0.875rem;
  font: inherit;
  cursor: pointer;
}

button:disabled {
  cursor: not-allowed;
}

button:focus-visible,
.table-scroll:focus-visible {
  outline: 3px solid #0b57d0;
  outline-offset: 2px;
}
</style>
