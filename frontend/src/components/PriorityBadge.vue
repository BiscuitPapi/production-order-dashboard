<script setup lang="ts">
import { computed } from 'vue';
import type { Priority, PriorityLevel } from '../types/order';

/*
 * The level is always written out; the styles (filled, outlined, plain) only add
 * emphasis. Screen readers get one clear phrase ("High priority, score 77")
 * instead of the visible "High · 77".
 */
const props = defineProps<{ priority: Priority | null }>();

const CLASS_BY_LEVEL: Record<PriorityLevel, string> = {
  High: 'priority--high',
  Medium: 'priority--medium',
  Low: 'priority--low',
};

const levelClass = computed(() =>
  props.priority === null ? undefined : CLASS_BY_LEVEL[props.priority.level],
);
</script>

<template>
  <span
    v-if="priority"
    class="priority"
    :class="levelClass"
    data-test="priority"
  >
    <span aria-hidden="true">
      {{ priority.level }}<span class="priority__sep"> · </span><span class="tabular">{{ priority.score }}</span>
    </span>
    <span class="visually-hidden">{{ priority.level }} priority, score {{ priority.score }}</span>
  </span>
  <span
    v-else
    data-test="priority"
  >
    <span
      class="no-priority"
      aria-hidden="true"
    >—</span>
    <span class="visually-hidden">No priority</span>
  </span>
</template>

<style scoped>
.priority {
  display: inline-flex;
  align-items: center;
  padding: 0.1875rem 0.625rem;
  border: 1px solid transparent;
  border-radius: var(--radius-control);
  font-size: var(--text-sm);
  font-weight: 600;
  line-height: 1.25;
  white-space: nowrap;
}

.priority__sep {
  padding-inline: 0.125rem;
}

/* High: filled, the strongest emphasis. */
.priority--high {
  color: var(--priority-high-text);
  background: var(--priority-high-bg);
}

/* Medium: outlined. */
.priority--medium {
  color: var(--priority-medium-text);
  background: var(--priority-medium-bg);
  border-color: var(--priority-medium-border);
}

/* Low: plain muted text, no box. */
.priority--low {
  color: var(--priority-low-text);
  font-weight: 400;
}

.no-priority {
  color: var(--color-text-muted);
}
</style>
