<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import { ApiError } from '../api/orders';
import { useAuthStore } from '../stores/auth';

const auth = useAuthStore();

type Field = 'username' | 'password';

const username = ref('');
const password = ref('');
const errors = ref<Partial<Record<Field, string>>>({});
const formError = ref('');
const submitting = ref(false);

const usernameInput = ref<HTMLInputElement | null>(null);
const passwordInput = ref<HTMLInputElement | null>(null);

/** The button that opened the form; Cancel returns focus there. */
let opener: HTMLElement | null = null;

function errorId(field: Field): string {
  return `sign-in-${field}-error`;
}

/** Links a field to its own error, or to the form error after a failed sign-in. */
function describedBy(field: Field) {
  if (errors.value[field] !== undefined) {
    return { 'aria-invalid': 'true' as const, 'aria-describedby': errorId(field) };
  }
  return formError.value === '' ? {} : { 'aria-describedby': 'sign-in-form-error' };
}

async function onSubmit(): Promise<void> {
  if (submitting.value) {
    return;
  }
  formError.value = '';
  const next: Partial<Record<Field, string>> = {};
  if (username.value.trim() === '') {
    next.username = 'Enter your username.';
  }
  if (password.value === '') {
    next.password = 'Enter your password.';
  }
  errors.value = next;
  if (next.username !== undefined || next.password !== undefined) {
    await nextTick();
    (next.username !== undefined ? usernameInput : passwordInput).value?.focus();
    return;
  }

  submitting.value = true;
  try {
    await auth.signIn(username.value.trim(), password.value);
  } catch (error) {
    formError.value =
      error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
    password.value = '';
    await nextTick();
    usernameInput.value?.focus();
  } finally {
    submitting.value = false;
  }
}

async function onCancel(): Promise<void> {
  const target = opener;
  auth.closeSignIn();
  await nextTick();
  if (target?.isConnected) {
    target.focus();
  }
}

onMounted(() => {
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  usernameInput.value?.focus();
});
</script>

<template>
  <form
    class="sign-in"
    novalidate
    aria-labelledby="sign-in-heading"
    @submit.prevent="onSubmit"
  >
    <h3 id="sign-in-heading">
      Sign in
    </h3>

    <p
      v-if="formError"
      id="sign-in-form-error"
      role="alert"
      class="form-error"
    >
      {{ formError }}
    </p>

    <div class="field">
      <label for="sign-in-username">Username</label>
      <input
        id="sign-in-username"
        ref="usernameInput"
        v-model="username"
        type="text"
        name="username"
        autocomplete="username"
        autocapitalize="none"
        spellcheck="false"
        v-bind="describedBy('username')"
      >
      <p
        v-if="errors.username"
        :id="errorId('username')"
        class="field-error"
      >
        {{ errors.username }}
      </p>
    </div>

    <div class="field">
      <label for="sign-in-password">Password</label>
      <input
        id="sign-in-password"
        ref="passwordInput"
        v-model="password"
        type="password"
        name="password"
        autocomplete="current-password"
        v-bind="describedBy('password')"
      >
      <p
        v-if="errors.password"
        :id="errorId('password')"
        class="field-error"
      >
        {{ errors.password }}
      </p>
    </div>

    <div class="sign-in__actions">
      <button
        type="submit"
        class="btn btn-primary"
        :aria-disabled="submitting ? 'true' : undefined"
      >
        {{ submitting ? 'Signing in…' : 'Sign in' }}
      </button>
      <button
        type="button"
        class="btn btn-secondary"
        @click="onCancel"
      >
        Cancel
      </button>
    </div>
  </form>
</template>

<style scoped>
.sign-in {
  display: grid;
  gap: var(--space-4);
  max-width: 28rem;
}

h3 {
  margin: 0;
  font-size: var(--text-md);
  font-weight: 600;
}

.field {
  display: grid;
  gap: var(--space-1);
}

label {
  font-weight: 600;
}

input {
  width: 100%;
  min-height: var(--control-height);
  padding: var(--space-2) var(--space-3);
  background: var(--color-surface);
  border: 1px solid var(--color-border-control);
  border-radius: var(--radius-control);
}

input:hover {
  border-color: var(--color-text-muted);
}

input[aria-invalid='true'] {
  border: 2px solid var(--color-danger-border);
  padding: calc(var(--space-2) - 1px) calc(var(--space-3) - 1px);
}

.field-error {
  color: var(--color-danger-text);
  font-size: var(--text-sm);
  font-weight: 600;
}

.form-error {
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-danger-border);
  border-radius: var(--radius-control);
  color: var(--color-danger-text);
  background: var(--color-danger-bg);
  font-weight: 600;
}

.sign-in__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}
</style>
