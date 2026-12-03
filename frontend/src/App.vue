<script setup lang="ts">
import CreateOrderForm from './components/CreateOrderForm.vue';
import OrderList from './components/OrderList.vue';
</script>

<template>
  <header class="app-bar">
    <div class="app-bar__inner">
      <h1>Production Order Dashboard</h1>
    </div>
  </header>
  <main class="app-main">
    <CreateOrderForm />
    <OrderList />
  </main>
</template>

<style scoped>
.app-bar {
  background: var(--color-shell);
  color: var(--color-on-shell);
}

.app-bar__inner,
.app-main {
  max-width: 80rem;
  margin: 0 auto;
  padding-inline: var(--space-3);
}

.app-bar__inner {
  padding-block: var(--space-4);
}

.app-main {
  display: grid;
  gap: var(--space-5);
  padding-block: var(--space-5) var(--space-7);
}

@media (min-width: 640px) {
  .app-bar__inner,
  .app-main {
    padding-inline: var(--space-5);
  }
}

@media (min-width: 1024px) {
  .app-bar__inner,
  .app-main {
    padding-inline: var(--space-6);
  }
}
</style>
