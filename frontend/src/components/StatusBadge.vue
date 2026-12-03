<script setup lang="ts">
import { computed } from 'vue';
import type { OrderStatus } from '../types/order';

const props = defineProps<{ status: OrderStatus }>();

const CLASS_BY_STATUS: Record<OrderStatus, string> = {
  Pending: 'status--pending',
  'In Progress': 'status--in-progress',
  Completed: 'status--completed',
};

const statusClass = computed(() => CLASS_BY_STATUS[props.status]);
</script>

<template>
  <!--
    The status is always written out. Colour and the mark's shape (hollow ring,
    half-filled ring, filled dot) only add to the text.
  -->
  <span
    class="status"
    :class="statusClass"
  >{{ status }}</span>
</template>

<style scoped>
.status {
  --mark: currentColor;

  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: 0.1875rem 0.625rem 0.1875rem 0.5rem;
  border: 1px solid var(--mark);
  border-radius: 999px;
  font-size: var(--text-sm);
  font-weight: 600;
  line-height: 1.25;
  white-space: nowrap;
}

/* The mark: drawn with CSS, decorative (the text carries the meaning). */
.status::before {
  content: '';
  flex: none;
  width: 0.625rem;
  height: 0.625rem;
  border-radius: 50%;
  border: 2px solid var(--mark);
}

.status--pending {
  --mark: var(--status-pending-mark);

  color: var(--status-pending-text);
  background: var(--status-pending-bg);
}

/* Pending: hollow ring */
.status--pending::before {
  background: transparent;
}

.status--in-progress {
  --mark: var(--status-progress-mark);

  color: var(--status-progress-text);
  background: var(--status-progress-bg);
}

/* In Progress: half-filled ring */
.status--in-progress::before {
  background: linear-gradient(90deg, var(--mark) 50%, transparent 50%);
}

.status--completed {
  --mark: var(--status-completed-mark);

  color: var(--status-completed-text);
  background: var(--status-completed-bg);
}

/* Completed: filled dot */
.status--completed::before {
  background: var(--mark);
}
</style>
