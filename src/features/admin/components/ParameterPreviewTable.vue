<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ParameterPreview, PreviewResult } from '@/features/admin/api/parameters.types'
import { formatCurrency, formatInstallment, formatRate } from '@/shared/format'

/** US11: the standard simulation with the values in force and with the proposed ones, side by side. */
const props = defineProps<{ preview: ParameterPreview }>()
const { t } = useI18n()

type Row = { key: string; current: string; proposed: string; difference: string; changed: boolean }

function amount(value: number | null, format: (n: number) => string) {
  return value === null ? t('parameters.preview.nothingToFinance') : format(value)
}

function difference(current: number | null, proposed: number | null, format: (n: number) => string) {
  if (current === null || proposed === null) return t('parameters.preview.notComparable')
  // Rates are fractions (0.0065 is 0.65%), so cents are not enough precision: round to 6 decimals.
  const delta = Math.round((proposed - current) * 1e6) / 1e6
  if (delta === 0) return t('parameters.preview.noChange')
  return `${delta > 0 ? '+' : '-'}${format(Math.abs(delta))}`
}

const rows = computed<Row[]>(() => {
  const { current, proposed } = props.preview
  const line = (key: string, pick: (r: PreviewResult) => number | null, format: (n: number) => string): Row => ({
    key,
    current: amount(pick(current), format),
    proposed: amount(pick(proposed), format),
    difference: difference(pick(current), pick(proposed), format),
    changed: pick(current) !== pick(proposed),
  })
  return [
    line('rate', (r) => r.annualEffectiveRate, formatRate),
    line('bonus', (r) => r.goodPayerBonus, formatCurrency),
    line('financed', (r) => r.financedAmount, formatCurrency),
    line('installment', (r) => r.monthlyInstallment, formatInstallment),
  ]
})

const example = computed(() => {
  const s = props.preview.standardSimulation
  return t('parameters.preview.example', {
    price: formatCurrency(s.propertyPrice),
    downPayment: formatCurrency(s.downPayment),
    years: s.termInMonths / 12,
  })
})
</script>

<template>
  <section class="preview" aria-live="polite">
    <h3 class="preview__title">{{ t('parameters.preview.title') }}</h3>
    <p class="preview__example">{{ example }}</p>
    <table class="preview__table">
      <caption class="sr-only">{{ t('parameters.preview.caption') }}</caption>
      <thead>
        <tr>
          <th scope="col">{{ t('parameters.preview.colConcept') }}</th>
          <th scope="col">{{ t('parameters.preview.colCurrent') }}</th>
          <th scope="col">{{ t('parameters.preview.colProposed') }}</th>
          <th scope="col">{{ t('parameters.preview.colDifference') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.key" :class="{ 'preview__row--changed': row.changed }">
          <th scope="row">{{ t(`parameters.preview.rows.${row.key}`) }}</th>
          <td>{{ row.current }}</td>
          <td><strong>{{ row.proposed }}</strong></td>
          <td>{{ row.difference }}</td>
        </tr>
      </tbody>
    </table>
    <p class="preview__note">{{ t('parameters.preview.notSaved') }}</p>
  </section>
</template>

<style scoped>
.preview {
  position: relative;
  border: 1px solid #cfe3e4;
  background: #f4fafa;
  border-radius: var(--radius-md);
  padding: var(--space-2);
  overflow-x: auto;
}

.preview__title {
  font-family: var(--font-heading);
  font-size: 1rem;
  color: var(--color-primary-dark);
}

.preview__example,
.preview__note {
  color: var(--color-neutral);
  font-size: 0.88rem;
  margin: 4px 0 var(--space-1);
}

.preview__note {
  margin: var(--space-1) 0 0;
}

.preview__table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.92rem;
}

.preview__table th,
.preview__table td {
  text-align: left;
  padding: 8px 10px;
  border-bottom: 1px solid #e3e9ea;
  white-space: nowrap;
}

.preview__table thead th {
  color: var(--color-neutral);
  font-weight: 600;
}

.preview__table tbody th {
  font-weight: 500;
}

.preview__row--changed td:last-child {
  color: var(--color-primary-dark);
  font-weight: 600;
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
