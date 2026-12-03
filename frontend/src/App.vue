<script setup lang="ts">
import CreateOrderForm from './components/CreateOrderForm.vue';
import OrderList from './components/OrderList.vue';
</script>

<template>
  <main>
    <h1>Production Order Dashboard</h1>
    <CreateOrderForm />
    <OrderList />
  </main>
</template>

<style>
body {
  margin: 0;
  font-family: system-ui, sans-serif;
  line-height: 1.5;
  color: #1f2328;
}

main {
  max-width: 64rem;
  margin: 0 auto;
  padding: 1rem;
}
</style>
