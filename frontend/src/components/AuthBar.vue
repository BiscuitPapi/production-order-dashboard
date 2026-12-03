<script setup lang="ts">
import { useAuthStore } from '../stores/auth';

const auth = useAuthStore();
</script>

<template>
  <div class="auth-bar">
    <p
      role="status"
      class="visually-hidden"
      data-test="auth-live-region"
    >
      {{ auth.message }}
    </p>
    <template v-if="auth.isSignedIn">
      <p
        class="auth-bar__user"
        data-test="signed-in-as"
      >
        Signed in as <strong>{{ auth.username }}</strong>
      </p>
      <button
        type="button"
        class="btn btn-on-shell"
        @click="auth.signOut()"
      >
        Sign out
      </button>
    </template>
    <button
      v-else-if="!auth.signInOpen"
      type="button"
      class="btn btn-on-shell"
      @click="auth.openSignIn()"
    >
      Sign in
    </button>
  </div>
</template>

<style scoped>
.auth-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
}

.auth-bar__user {
  overflow-wrap: anywhere;
}
</style>
