<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { ApiError, isFieldProblems } from '../api/orders';
import {
  NEW_ORDER_FIELDS,
  isNewOrderField,
  validateNewOrder,
  type FieldErrors,
  type NewOrderField,
} from '../domain/new-order';
import { useAuthStore } from '../stores/auth';
import { useOrdersStore } from '../stores/orders';
import { localToday } from '../utils/date';
import SignInForm from './SignInForm.vue';

const store = useOrdersStore();
const auth = useAuthStore();

const productName = ref('');
const quantity = ref<string | number>('');
const dueDate = ref('');

const errors = ref<FieldErrors>({});
const formError = ref('');
const successMessage = ref('');
const submitting = ref(false);
const today = ref(localToday());

const productNameInput = ref<HTMLInputElement | null>(null);
const quantityInput = ref<HTMLInputElement | null>(null);
const dueDateInput = ref<HTMLInputElement | null>(null);
const heading = ref<HTMLElement | null>(null);
const signedOutPrompt = ref<HTMLElement | null>(null);
const promptSignInButton = ref<HTMLButtonElement | null>(null);

/*
 * Focus after auth changes goes to a neutral element, never to an action button:
 * signed in -> the "New order" heading; signed out (button or a 401) -> the
 * signed-out message. Cancel on the sign-in form -> this panel's Sign in button,
 * because the button that opened the form is no longer on the page.
 */
watch(
  () => auth.isSignedIn,
  async (signedIn) => {
    if (signedIn) {
      errors.value = {};
      formError.value = '';
    }
    await nextTick();
    (signedIn ? heading : signedOutPrompt).value?.focus();
  },
);

watch(
  () => auth.signInOpen,
  async (open) => {
    if (open || auth.isSignedIn) {
      return;
    }
    await nextTick();
    promptSignInButton.value?.focus();
  },
);

const inputs: Record<NewOrderField, typeof productNameInput> = {
  productName: productNameInput,
  quantity: quantityInput,
  dueDate: dueDateInput,
};

function errorId(field: NewOrderField): string {
  return `new-order-${field}-error`;
}

/** Attributes that link a field to its error text while it has one. */
function errorAttrs(field: NewOrderField) {
  return errors.value[field] === undefined
    ? {}
    : { 'aria-invalid': 'true' as const, 'aria-describedby': errorId(field) };
}

async function focusFirstInvalidField(): Promise<void> {
  const first = NEW_ORDER_FIELDS.find((field) => errors.value[field] !== undefined);
  if (first === undefined) {
    return;
  }
  await nextTick();
  inputs[first].value?.focus();
}

function showServerError(error: unknown): void {
  if (error instanceof ApiError && error.status === 400 && isFieldProblems(error.details)) {
    const fieldErrors: FieldErrors = {};
    const unmapped: string[] = [];
    for (const problem of error.details) {
      if (isNewOrderField(problem.path)) {
        fieldErrors[problem.path] ??= problem.message;
      } else {
        unmapped.push(problem.message);
      }
    }
    errors.value = fieldErrors;
    if (unmapped.length > 0) {
      formError.value = unmapped.join(' ');
    } else if (Object.keys(fieldErrors).length === 0) {
      formError.value = error.message;
    }
    return;
  }
  formError.value =
    error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
}

/**
 * While submitting, the button is aria-disabled rather than disabled, so it keeps
 * focus (a disabled button drops focus to <body>). This guard ignores repeat submits.
 */
async function onSubmit(): Promise<void> {
  if (submitting.value) {
    return;
  }
  formError.value = '';
  successMessage.value = '';
  today.value = localToday();

  const result = validateNewOrder(
    { productName: productName.value, quantity: quantity.value, dueDate: dueDate.value },
    today.value,
  );
  if (!result.ok) {
    errors.value = result.errors;
    await focusFirstInvalidField();
    return;
  }

  errors.value = {};
  submitting.value = true;
  try {
    const created = await store.createOrder(result.input);
    productName.value = '';
    quantity.value = '';
    dueDate.value = '';
    successMessage.value = `Order ${created.id} created`;
    await nextTick();
    productNameInput.value?.focus();
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      // The store has signed out and announced it; the form is replaced by the prompt.
      return;
    }
    showServerError(error);
    await focusFirstInvalidField();
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <section
    class="create-order panel"
    aria-labelledby="new-order-heading"
  >
    <h2
      id="new-order-heading"
      ref="heading"
      tabindex="-1"
    >
      New order
    </h2>

    <p
      role="status"
      class="visually-hidden"
      data-test="form-live-region"
    >
      {{ successMessage }}
    </p>

    <div
      v-if="!auth.isSignedIn && !auth.signInOpen"
      ref="signedOutPrompt"
      class="signed-out"
      tabindex="-1"
      data-test="signed-out-prompt"
    >
      <p>Sign in to create orders or change their status.</p>
      <button
        ref="promptSignInButton"
        type="button"
        class="btn btn-secondary"
        @click="auth.openSignIn()"
      >
        Sign in
      </button>
    </div>

    <SignInForm v-else-if="!auth.isSignedIn" />

    <form
      v-else
      class="create-order__form"
      novalidate
      @submit.prevent="onSubmit"
    >
      <div
        v-if="formError"
        role="alert"
        class="form-error"
      >
        {{ formError }}
      </div>

      <div class="field field--name">
        <label for="new-order-productName">Product Name</label>
        <input
          id="new-order-productName"
          ref="productNameInput"
          v-model="productName"
          type="text"
          name="productName"
          autocomplete="off"
          v-bind="errorAttrs('productName')"
        >
        <p
          v-if="errors.productName"
          :id="errorId('productName')"
          class="field-error"
        >
          {{ errors.productName }}
        </p>
      </div>

      <div class="field field--quantity">
        <label for="new-order-quantity">Quantity</label>
        <input
          id="new-order-quantity"
          ref="quantityInput"
          v-model="quantity"
          type="number"
          name="quantity"
          min="1"
          step="1"
          inputmode="numeric"
          v-bind="errorAttrs('quantity')"
        >
        <p
          v-if="errors.quantity"
          :id="errorId('quantity')"
          class="field-error"
        >
          {{ errors.quantity }}
        </p>
      </div>

      <div class="field field--date">
        <label for="new-order-dueDate">Due Date</label>
        <input
          id="new-order-dueDate"
          ref="dueDateInput"
          v-model="dueDate"
          type="date"
          name="dueDate"
          :min="today"
          v-bind="errorAttrs('dueDate')"
        >
        <p
          v-if="errors.dueDate"
          :id="errorId('dueDate')"
          class="field-error"
        >
          {{ errors.dueDate }}
        </p>
      </div>

      <button
        type="submit"
        class="btn btn-primary create-order__submit"
        :aria-disabled="submitting ? 'true' : undefined"
      >
        {{ submitting ? 'Creating…' : 'Create order' }}
      </button>
    </form>
  </section>
</template>

<style scoped>
.create-order {
  display: grid;
  gap: var(--space-4);
}

.create-order__form {
  display: grid;
  gap: var(--space-4);
}

.signed-out {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  color: var(--color-text-muted);
}

.field {
  display: grid;
  gap: var(--space-1);
  align-content: start;
  min-width: 0;
}

label {
  font-size: var(--text-md);
  font-weight: 600;
}

input {
  width: 100%;
  min-height: var(--control-height);
  padding: var(--space-2) var(--space-3);
  background: var(--color-surface);
  border: 1px solid var(--color-border-control);
  border-radius: var(--radius-control);
  transition: border-color var(--transition-fast);
}

input:hover {
  border-color: var(--color-text-muted);
}

input[type='number'],
input[type='date'] {
  font-variant-numeric: tabular-nums;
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
  grid-column: 1 / -1;
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-danger-border);
  border-radius: var(--radius-control);
  color: var(--color-danger-text);
  background: var(--color-danger-bg);
  font-weight: 600;
}

.create-order__submit {
  width: 100%;
}

/* Two columns: name on its own row, quantity and date side by side. */
@media (min-width: 640px) {
  .create-order__form {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .field--name {
    grid-column: 1 / -1;
  }

  .create-order__submit {
    width: auto;
    justify-self: start;
  }
}

/* One row: name, quantity, date, button aligned with the inputs. */
@media (min-width: 1024px) {
  .create-order__form {
    grid-template-columns: minmax(0, 2fr) 9rem 12rem auto;
    column-gap: var(--space-3);
  }

  .field--name {
    grid-column: auto;
  }

  .create-order__submit {
    align-self: start;

    /* label line (1.5em at 16px) + the label gap */
    margin-top: calc(1.5rem + var(--space-1));
  }
}
</style>
