<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Select from 'primevue/select'
import Message from 'primevue/message'
import { parameterHistoryApi } from '@/features/admin/api/parameter-history.api'
import {
  parameterKeys,
  type ParameterChange,
  type ParameterKey,
  type ParameterValue,
} from '@/features/admin/api/parameter-history.types'
import { getStatus } from '@/shared/api/http'
import { formatCurrency, formatDateTime, formatRate } from '@/shared/format'

const { t, te } = useI18n()

const changes = ref<ParameterChange[]>([])
const isLoading = ref(false)
const error = ref<'forbidden' | 'load' | null>(null)
const parameterFilter = ref<ParameterKey | 'all'>('all')

const parameterOptions = computed(() => [
  { label: t('parameterHistory.allParameters'), value: 'all' },
  ...parameterKeys.map((value) => ({ label: parameterLabel(value), value })),
])

/** A key the web does not know yet is shown as the API sends it. */
function parameterLabel(key: string) {
  const path = `parameterHistory.parameters.${key}`
  return te(path) ? t(path) : key
}

/** Each bonus range is one line: price range and bonus. */
function valueLines(value: ParameterValue): string[] {
  switch (value.kind) {
    case 'rate':
      return [formatRate(value.rate)]
    case 'bonusRanges':
      return value.ranges.map((range) =>
        t('parameterHistory.bonusRange', {
          min: formatCurrency(range.minPrice),
          max: formatCurrency(range.maxPrice),
          bonus: formatCurrency(range.bonus),
        }),
      )
    case 'raw':
      return [value.text]
  }
}

const isLink = (document: string) => /^https?:\/\//i.test(document)

async function loadHistory() {
  isLoading.value = true
  error.value = null
  try {
    changes.value = await parameterHistoryApi.list(
      parameterFilter.value === 'all' ? undefined : parameterFilter.value,
    )
  } catch (e) {
    changes.value = []
    error.value = getStatus(e) === 403 ? 'forbidden' : 'load'
  } finally {
    isLoading.value = false
  }
}

// The filter is applied by the API (parameterKey), so the list is requested again when it changes.
watch(parameterFilter, loadHistory)
onMounted(loadHistory)
</script>

<template>
  <div class="history">
    <nav class="breadcrumb" :aria-label="t('parameterHistory.title')">
      <span>{{ t('parameterHistory.breadcrumbAdmin') }}</span> <i class="pi pi-angle-right" aria-hidden="true" />
      <strong>{{ t('parameterHistory.title') }}</strong>
    </nav>

    <div class="history__header">
      <div>
        <h1>{{ t('parameterHistory.title') }}</h1>
        <p>{{ t('parameterHistory.intro') }}</p>
      </div>
      <Button
        :label="t('parameterHistory.refresh')"
        icon="pi pi-refresh"
        severity="secondary"
        outlined
        :loading="isLoading"
        @click="loadHistory"
      />
    </div>

    <div class="history__table-card">
      <div class="history__filters">
        <label for="parameter-filter" class="history__filter-label">{{ t('parameterHistory.parameterLabel') }}</label>
        <Select
          v-model="parameterFilter"
          input-id="parameter-filter"
          :options="parameterOptions"
          option-label="label"
          option-value="value"
          class="history__filter-select"
          :aria-label="t('parameterHistory.filterByParameter')"
        />
        <span class="history__count" aria-live="polite">{{ t('parameterHistory.count', { count: changes.length }) }}</span>
      </div>

      <Message v-if="error === 'forbidden'" severity="warn" :closable="false">
        {{ t('parameterHistory.forbidden') }}
      </Message>

      <Message v-else-if="error === 'load'" severity="error" :closable="false">
        {{ t('parameterHistory.loadError') }}
        <Button :label="t('parameterHistory.retry')" size="small" text @click="loadHistory" />
      </Message>

      <p v-else-if="isLoading" class="history__state" role="status">{{ t('parameterHistory.loading') }}</p>

      <p v-else-if="changes.length === 0" class="history__state">{{ t('parameterHistory.empty') }}</p>

      <table v-else class="history__table">
        <caption class="sr-only">{{ t('parameterHistory.tableCaption') }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t('parameterHistory.colDate') }}</th>
            <th scope="col">{{ t('parameterHistory.colParameter') }}</th>
            <th scope="col">{{ t('parameterHistory.colPrevious') }}</th>
            <th scope="col">{{ t('parameterHistory.colNew') }}</th>
            <th scope="col">{{ t('parameterHistory.colChangedBy') }}</th>
            <th scope="col">{{ t('parameterHistory.colDocument') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="change in changes" :key="change.id">
            <td class="history__nowrap">{{ formatDateTime(change.changedAtUtc) }}</td>
            <td class="history__parameter"><strong>{{ parameterLabel(change.parameterKey) }}</strong></td>
            <td>
              <span v-if="change.previousValue === null" class="history__muted">{{ t('parameterHistory.firstValue') }}</span>
              <ul v-else class="history__values">
                <li v-for="(line, index) in valueLines(change.previousValue)" :key="index">{{ line }}</li>
              </ul>
            </td>
            <td>
              <ul class="history__values">
                <li v-for="(line, index) in valueLines(change.newValue)" :key="index">{{ line }}</li>
              </ul>
            </td>
            <td>
              {{ change.changedBy.fullName }}
              <span class="history__muted history__email">{{ change.changedBy.email }}</span>
            </td>
            <td class="history__document">
              <a v-if="isLink(change.supportingDocument)" :href="change.supportingDocument" target="_blank" rel="noopener noreferrer">
                {{ change.supportingDocument }}
              </a>
              <template v-else>{{ change.supportingDocument }}</template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.history {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.85rem;
  color: var(--color-neutral);
}

.history__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.history__header h1 {
  font-family: var(--font-heading);
  font-size: 1.6rem;
  color: var(--color-text);
}

.history__header p {
  color: var(--color-neutral);
  max-width: 60ch;
}

.history__table-card {
  background: #fff;
  border: 1px solid #e3e9ea;
  border-radius: var(--radius-md);
  padding: var(--space-3);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  overflow-x: auto;
  min-width: 0;
  position: relative; /* keeps the visually hidden caption inside the scroll area */
}

.history__filters {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.history__filter-label {
  font-weight: 500;
}

.history__filter-select {
  min-width: 240px;
}

.history__count {
  margin-left: auto;
  color: var(--color-neutral);
  font-size: 0.9rem;
}

.history__state {
  padding: var(--space-4) 0;
  text-align: center;
  color: var(--color-neutral);
}

.history__table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.92rem;
}

.history__table th {
  text-align: left;
  padding: 10px 12px;
  color: var(--color-neutral);
  font-weight: 600;
  border-bottom: 2px solid #e3e9ea;
  white-space: nowrap;
}

.history__table td {
  padding: 12px;
  border-bottom: 1px solid #eef1f2;
  vertical-align: top;
}

.history__nowrap {
  white-space: nowrap;
}

.history__parameter {
  min-width: 170px;
}

/* A long link or resolution number wraps inside its column instead of leaving the card. */
.history__document {
  min-width: 180px;
  max-width: 260px;
  overflow-wrap: anywhere;
}

.history__values {
  margin: 0;
  padding: 0;
  list-style: none;
  white-space: nowrap;
}

.history__muted {
  color: var(--color-neutral);
}

.history__email {
  display: block;
  font-size: 0.85rem;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
