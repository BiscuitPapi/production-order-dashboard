import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import {
  ApiError,
  createOrder as postOrder,
  listOrders,
  updateOrderStatus,
  type NewOrderInput,
} from '../api/orders';
import type { ListMeta, Order, OrderSort, OrderStatus } from '../types/order';
import { useAuthStore } from './auth';

export const PAGE_SIZE = 20;

export type LoadState = 'idle' | 'loading' | 'success' | 'error';

const FALLBACK_ERROR_MESSAGE = 'Something went wrong while loading orders.';
const FALLBACK_SAVE_MESSAGE = 'Something went wrong while saving.';

/** Result of the last status change, shown and announced by the list. */
export interface Notice {
  kind: 'success' | 'error';
  text: string;
}

export interface FetchOptions {
  /**
   * Refresh without showing a loading state (after a create or a 409), so the
   * table does not go busy and the live region does not say "Loading orders…".
   */
  background?: boolean;
}

/**
 * Orders shown in the list. Components read state from here and call actions;
 * they never call fetch themselves. Create and status-change actions (#6) belong
 * here too and can refetch the current page with fetchOrders().
 */
/** The token was missing, invalid or expired. */
function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

export const useOrdersStore = defineStore('orders', () => {
  const auth = useAuthStore();
  const orders = ref<Order[]>([]);
  const meta = ref<ListMeta | null>(null);
  const loadState = ref<LoadState>('idle');
  const errorMessage = ref('');
  /** Page asked for most recently; "Try again" fetches this page. */
  const requestedPage = ref(1);
  /** Sort for every list request: paging, Try again and refreshes keep it. */
  const sort = ref<OrderSort>('due');

  /** Orders with a status change in flight. */
  const savingIds = ref(new Set<number>());
  const notice = ref<Notice | null>(null);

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

  async function fetchOrders(
    page: number = requestedPage.value,
    { background = false }: FetchOptions = {},
  ): Promise<void> {
    const request = ++latestRequest;
    requestedPage.value = page;
    if (!background) {
      loadState.value = 'loading';
      errorMessage.value = '';
      notice.value = null;
    }

    try {
      const result = await listOrders({
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
        sort: sort.value,
      });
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

  /** Changes the sort and loads page 1 with it. */
  function setSort(next: OrderSort): Promise<void> {
    sort.value = next;
    return fetchOrders(1);
  }

  function isSaving(id: number): boolean {
    return savingIds.value.has(id);
  }

  /**
   * Creates an order, then refreshes the current page. Errors are rethrown as they
   * are, so the form can show 400 field problems next to the right fields. A 401
   * signs out first, which announces that the session has expired.
   */
  async function createOrder(input: NewOrderInput): Promise<Order> {
    let created: Order;
    try {
      created = await postOrder(input, auth.token);
    } catch (error) {
      if (isUnauthorized(error)) {
        auth.signOut('expired');
      }
      throw error;
    }
    await fetchOrders(requestedPage.value, { background: true });
    return created;
  }

  /**
   * Changes one order's status. Never throws; the outcome is in `notice`. A 401 signs
   * out instead, and the auth store announces that the session has expired.
   */
  async function changeStatus(id: number, status: OrderStatus): Promise<void> {
    savingIds.value.add(id);
    notice.value = null;
    try {
      const updated = await updateOrderStatus(id, status, auth.token);
      orders.value = orders.value.map((order) => (order.id === id ? updated : order));
      notice.value = { kind: 'success', text: `Order ${id} is now ${updated.status}` };
    } catch (error) {
      if (isUnauthorized(error)) {
        auth.signOut('expired');
      } else if (error instanceof ApiError && error.status === 409) {
        notice.value = {
          kind: 'error',
          text: `Order ${id} was not changed: ${error.message}. The list has been refreshed.`,
        };
        await fetchOrders(requestedPage.value, { background: true });
      } else {
        const message = error instanceof ApiError ? error.message : FALLBACK_SAVE_MESSAGE;
        notice.value = { kind: 'error', text: `Order ${id} was not changed: ${message}` };
      }
    } finally {
      savingIds.value.delete(id);
    }
  }

  return {
    orders,
    meta,
    loadState,
    errorMessage,
    requestedPage,
    sort,
    setSort,
    currentPage,
    totalPages,
    hasPrevious,
    hasNext,
    rangeStart,
    rangeEnd,
    savingIds,
    notice,
    isSaving,
    fetchOrders,
    createOrder,
    changeStatus,
  };
});
