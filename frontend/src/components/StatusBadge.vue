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
  <!-- The status is always written out; colour only adds to the text. -->
  <span
    class="status"
    :class="statusClass"
  >{{ status }}</span>
</template>

<style scoped>
.status {
  display: inline-block;
  padding: 0.125rem 0.5rem;
  border: 1px solid currentColor;
  border-radius: 999px;
  font-size: 0.875rem;
  white-space: nowrap;
}

.status--pending {
  color: #6b4e00;
  background: #fff4d6;
}

.status--in-progress {
  color: #0b4a8b;
  background: #e3f0ff;
}

.status--completed {
  color: #1d5e2a;
  background: #e4f5e7;
}
</style>
