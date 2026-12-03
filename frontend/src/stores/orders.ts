import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { ApiError, listOrders } from '../api/orders';
import type { ListMeta, Order } from '../types/order';

export const PAGE_SIZE = 20;

export type LoadState = 'idle' | 'loading' | 'success' | 'error';

const FALLBACK_ERROR_MESSAGE = 'Something went wrong while loading orders.';

/**
 * Orders shown in the list. Components read state from here and call actions;
 * they never call fetch themselves. Create and status-change actions (#6) belong
 * here too and can refetch the current page with fetchOrders().
 */
export const useOrdersStore = defineStore('orders', () => {
  const orders = ref<Order[]>([]);
  const meta = ref<ListMeta | null>(null);
  const loadState = ref<LoadState>('idle');
  const errorMessage = ref('');
  /** Page asked for most recently; "Try again" fetches this page. */
  const requestedPage = ref(1);

  /** Guards against an older, slower response overwriting a newer one. */
  let latestRequest = 0;

  /** Page currently on screen, 1-based. */
  const currentPage = computed(() =>
    meta.value === null ? 1 : Math.floor(meta.value.offset / PAGE_SIZE) + 1,
  );
  const totalPages = computed(() =>
    meta.value === null ? 0 : Math.ceil(meta.value.total / PAGE_SIZE),
  );
  const hasPrevious = computed(() => currentPage.value > 1);
  const hasNext = computed(() => currentPage.value < totalPages.value);
  /** 1-based position of the first row shown, or 0 when there are none. */
  const rangeStart = computed(() =>
    meta.value === null || orders.value.length === 0 ? 0 : meta.value.offset + 1,
  );
  const rangeEnd = computed(() =>
    meta.value === null ? 0 : meta.value.offset + orders.value.length,
  );

  async function fetchOrders(page: number = requestedPage.value): Promise<void> {
    const request = ++latestRequest;
    requestedPage.value = page;
    loadState.value = 'loading';
    errorMessage.value = '';

    try {
      const result = await listOrders({ limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
      if (request !== latestRequest) {
        return;
      }
      orders.value = result.data;
      meta.value = result.meta;
      loadState.value = 'success';
    } catch (error) {
      if (request !== latestRequest) {
        return;
      }
      errorMessage.value = error instanceof ApiError ? error.message : FALLBACK_ERROR_MESSAGE;
      loadState.value = 'error';
    }
  }

  return {
    orders,
    meta,
    loadState,
    errorMessage,
    requestedPage,
    currentPage,
    totalPages,
    hasPrevious,
    hasNext,
    rangeStart,
    rangeEnd,
    fetchOrders,
  };
});
