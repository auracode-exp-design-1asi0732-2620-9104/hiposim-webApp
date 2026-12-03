<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import InputNumber from 'primevue/inputnumber'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import { parametersApi } from '@/features/admin/api/parameters.api'
import {
  documentError,
  fractionToPercent,
  MAX_BONUS_RANGES,
  MAX_DOCUMENT_LENGTH,
  percentToFraction,
  rateError,
  toBonusRanges,
  validateRanges,
  type EditableRange,
} from '@/features/admin/api/parameters.rules'
import type { FinancialParameters, ParameterPreview } from '@/features/admin/api/parameters.types'
import ParameterPreviewTable from '@/features/admin/components/ParameterPreviewTable.vue'
import { getProblem, getStatus } from '@/shared/api/http'
import { formatCurrency, formatDateTime, formatRate } from '@/shared/format'
import { intlLocale } from '@/i18n'

const { t } = useI18n()

const parameters = ref<FinancialParameters | null>(null)
const isLoading = ref(false)
const loadError = ref(false)

/** One form per parameter: US09 (rate) and US10 (bonus ranges). Both have the preview of US11. */
type Section = 'rate' | 'ranges'

interface FormState {
  document: string
  preview: ParameterPreview | null
  previewing: boolean
  saving: boolean
  /** Fields are only marked after the first attempt, so an empty form is not shown in red. */
  submitted: boolean
  /** The document is only needed to save, so a preview does not mark it. */
  saveAttempted: boolean
  /** i18n key of the success or error message, plus the API details of a 400. */
  result: { severity: 'success' | 'error' | 'warn'; key: string; params?: Record<string, string> } | null
  apiErrors: string[]
}

const newForm = (): FormState => ({
  document: '',
  preview: null,
  previewing: false,
  saving: false,
  submitted: false,
  saveAttempted: false,
  result: null,
  apiErrors: [],
})

const forms = reactive<Record<Section, FormState>>({ rate: newForm(), ranges: newForm() })

const ratePercent = ref<number | null>(null)
const ranges = ref<EditableRange[]>([])

function fillFrom(values: FinancialParameters) {
  parameters.value = values
  ratePercent.value = fractionToPercent(values.annualEffectiveRate)
  ranges.value = values.goodPayerBonusRanges.map((range) => ({ ...range }))
}

async function load() {
  isLoading.value = true
  loadError.value = false
  try {
    fillFrom(await parametersApi.get())
  } catch {
    loadError.value = true
  } finally {
    isLoading.value = false
  }
}

onMounted(load)

// ---------- validation ----------

const rateFieldError = computed(() => rateError(ratePercent.value))
const rangesValidation = computed(() => validateRanges(ranges.value))
const documentFieldError = (section: Section) => documentError(forms[section].document)

const rateChanged = computed(
  () => parameters.value !== null && ratePercent.value !== fractionToPercent(parameters.value.annualEffectiveRate),
)
const rangesChanged = computed(
  () =>
    parameters.value !== null &&
    JSON.stringify(ranges.value) !== JSON.stringify(parameters.value.goodPayerBonusRanges),
)

// A preview belongs to the values it was calculated with: editing them again hides it.
watch(ratePercent, () => (forms.rate.preview = null))
watch(ranges, () => (forms.ranges.preview = null), { deep: true })

// ---------- bonus table editing ----------

function addRange() {
  const last = ranges.value[ranges.value.length - 1]
  ranges.value.push({ minPrice: last?.maxPrice ?? 0, maxPrice: null, bonus: null })
}

function removeRange(index: number) {
  ranges.value.splice(index, 1)
}

function resetSection(section: Section) {
  if (!parameters.value) return
  if (section === 'rate') ratePercent.value = fractionToPercent(parameters.value.annualEffectiveRate)
  else ranges.value = parameters.value.goodPayerBonusRanges.map((range) => ({ ...range }))
  Object.assign(forms[section], newForm())
}

// ---------- preview (US11) and save (US09, US10) ----------

function valuesAreValid(section: Section) {
  return section === 'rate' ? rateFieldError.value === null : rangesValidation.value.valid
}

function showApiError(section: Section, error: unknown, key: string) {
  const status = getStatus(error)
  const form = forms[section]
  if (status === 403) {
    form.result = { severity: 'warn', key: 'parameters.forbidden' }
    return
  }
  if (status === 400) {
    const errors = getProblem(error)?.errors ?? {}
    form.apiErrors = Object.values(errors).flat()
    form.result = { severity: 'error', key: 'parameters.rejected' }
    return
  }
  form.result = { severity: 'error', key }
}

async function preview(section: Section) {
  const form = forms[section]
  form.submitted = true
  form.result = null
  form.apiErrors = []
  if (!valuesAreValid(section)) return

  form.previewing = true
  try {
    form.preview = await parametersApi.preview(
      section === 'rate'
        ? { annualEffectiveRate: percentToFraction(ratePercent.value!) }
        : { goodPayerBonusRanges: toBonusRanges(ranges.value) },
    )
  } catch (error) {
    showApiError(section, error, 'parameters.previewError')
  } finally {
    form.previewing = false
  }
}

async function save(section: Section) {
  const form = forms[section]
  form.submitted = true
  form.saveAttempted = true
  form.result = null
  form.apiErrors = []
  if (!valuesAreValid(section) || documentFieldError(section)) return

  form.saving = true
  try {
    const saved =
      section === 'rate'
        ? await parametersApi.updateRate(percentToFraction(ratePercent.value!), form.document.trim())
        : await parametersApi.updateBonusRanges(toBonusRanges(ranges.value), form.document.trim())
    fillFrom(saved)
    const since = section === 'rate' ? saved.effectiveFrom.annualEffectiveRate : saved.effectiveFrom.goodPayerBonusRanges
    Object.assign(form, newForm())
    form.result = {
      severity: 'success',
      key: section === 'rate' ? 'parameters.rate.saved' : 'parameters.ranges.saved',
      params: { date: since ? formatDateTime(since) : '' },
    }
  } catch (error) {
    showApiError(section, error, 'parameters.saveError')
  } finally {
    form.saving = false
  }
}

function effectiveText(date: string | null) {
  return date ? t('parameters.effectiveSince', { date: formatDateTime(date) }) : t('parameters.referenceValue')
}

const showError = (section: Section, key: string | null) => (forms[section].submitted ? key : null)
const showDocumentError = (section: Section) => (forms[section].saveAttempted ? documentFieldError(section) : null)
</script>

<template>
  <div class="params">
    <nav class="breadcrumb" :aria-label="t('parameters.title')">
      <span>{{ t('parameterHistory.breadcrumbAdmin') }}</span> <i class="pi pi-angle-right" aria-hidden="true" />
      <strong>{{ t('parameters.title') }}</strong>
    </nav>

    <div class="params__header">
      <h1>{{ t('parameters.title') }}</h1>
      <p>{{ t('parameters.intro') }}</p>
    </div>

    <p v-if="isLoading" class="params__state" role="status">{{ t('parameters.loading') }}</p>

    <Message v-else-if="loadError" severity="error" :closable="false">
      {{ t('parameters.loadError') }}
      <Button :label="t('parameterHistory.retry')" size="small" text @click="load" />
    </Message>

    <template v-else-if="parameters">
      <!-- US09: reference TEA -->
      <section class="card" aria-labelledby="rate-title">
        <header class="card__header">
          <div>
            <h2 id="rate-title">{{ t('parameters.rate.title') }}</h2>
            <p class="card__help">{{ t('parameters.rate.help') }}</p>
          </div>
          <div class="card__current">
            <span>{{ t('parameters.inForce') }}</span>
            <strong data-test="current-rate">{{ formatRate(parameters.annualEffectiveRate) }}</strong>
            <small>{{ effectiveText(parameters.effectiveFrom.annualEffectiveRate) }}</small>
          </div>
        </header>

        <div class="card__fields">
          <div class="field">
            <label for="rate-input">{{ t('parameters.rate.newValue') }}</label>
            <InputNumber
              v-model="ratePercent"
              input-id="rate-input"
              mode="decimal"
              :locale="intlLocale()"
              :min-fraction-digits="2"
              :max-fraction-digits="4"
              suffix=" %"
              :invalid="!!showError('rate', rateFieldError)"
              :aria-describedby="showError('rate', rateFieldError) ? 'rate-error' : undefined"
              fluid
            />
            <small v-if="showError('rate', rateFieldError)" id="rate-error" class="field-error" role="alert">
              {{ t(rateFieldError!) }}
            </small>
          </div>

          <div class="field field--wide">
            <label for="rate-document">{{ t('parameters.document') }}</label>
            <InputText
              id="rate-document"
              v-model="forms.rate.document"
              :maxlength="MAX_DOCUMENT_LENGTH"
              :placeholder="t('parameters.documentPlaceholder')"
              :invalid="!!showDocumentError('rate')"
              :aria-describedby="showDocumentError('rate') ? 'rate-document-error' : 'rate-document-help'"
              fluid
            />
            <small v-if="showDocumentError('rate')" id="rate-document-error" class="field-error" role="alert">
              {{ t(documentFieldError('rate')!) }}
            </small>
            <small v-else id="rate-document-help" class="field-help">{{ t('parameters.documentHelp') }}</small>
          </div>
        </div>

        <div class="card__actions">
          <Button
            :label="t('parameters.previewAction')"
            icon="pi pi-eye"
            severity="secondary"
            outlined
            :loading="forms.rate.previewing"
            :disabled="!rateChanged"
            data-test="rate-preview"
            @click="preview('rate')"
          />
          <Button
            :label="t('parameters.rate.save')"
            icon="pi pi-check"
            :loading="forms.rate.saving"
            :disabled="!rateChanged"
            data-test="rate-save"
            @click="save('rate')"
          />
          <Button v-if="rateChanged" :label="t('parameters.discard')" text @click="resetSection('rate')" />
        </div>

        <ParameterPreviewTable v-if="forms.rate.preview" :preview="forms.rate.preview" />

        <Message v-if="forms.rate.result" :severity="forms.rate.result.severity" :closable="false" data-test="rate-result">
          {{ t(forms.rate.result.key, forms.rate.result.params ?? {}) }}
          <ul v-if="forms.rate.apiErrors.length" class="api-errors">
            <li v-for="message in forms.rate.apiErrors" :key="message">{{ message }}</li>
          </ul>
        </Message>
      </section>

      <!-- US10: Bono del Buen Pagador ranges -->
      <section class="card" aria-labelledby="ranges-title">
        <header class="card__header">
          <div>
            <h2 id="ranges-title">{{ t('parameters.ranges.title') }}</h2>
            <p class="card__help">{{ t('parameters.ranges.help') }}</p>
          </div>
          <div class="card__current">
            <span>{{ t('parameters.inForce') }}</span>
            <strong>{{ t('parameters.ranges.count', { count: parameters.goodPayerBonusRanges.length }) }}</strong>
            <small>{{ effectiveText(parameters.effectiveFrom.goodPayerBonusRanges) }}</small>
          </div>
        </header>

        <div class="ranges">
          <table class="ranges__table">
            <caption class="sr-only">{{ t('parameters.ranges.caption') }}</caption>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">{{ t('parameters.ranges.minPrice') }}</th>
                <th scope="col">{{ t('parameters.ranges.maxPrice') }}</th>
                <th scope="col">{{ t('parameters.ranges.bonus') }}</th>
                <th scope="col"><span class="sr-only">{{ t('parameters.ranges.actions') }}</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(range, index) in ranges" :key="index" data-test="range-row">
                <td>{{ index + 1 }}</td>
                <td v-for="field in (['minPrice', 'maxPrice', 'bonus'] as const)" :key="field">
                  <InputNumber
                    v-model="range[field]"
                    mode="currency"
                    currency="PEN"
                    :locale="intlLocale()"
                    :max-fraction-digits="0"
                    :min="0"
                    :input-id="`range-${index}-${field}`"
                    :aria-label="t(`parameters.ranges.${field}Of`, { n: index + 1 })"
                    :invalid="!!showError('ranges', rangesValidation.rows[index]?.[field] ?? null)"
                    fluid
                  />
                  <small
                    v-if="showError('ranges', rangesValidation.rows[index]?.[field] ?? null)"
                    class="field-error"
                    role="alert"
                  >
                    {{ t(rangesValidation.rows[index]![field]!) }}
                  </small>
                </td>
                <td>
                  <Button
                    icon="pi pi-trash"
                    severity="danger"
                    text
                    rounded
                    :aria-label="t('parameters.ranges.remove', { n: index + 1 })"
                    :disabled="ranges.length === 1"
                    @click="removeRange(index)"
                  />
                </td>
              </tr>
            </tbody>
          </table>

          <small v-if="showError('ranges', rangesValidation.table)" class="field-error" role="alert" data-test="ranges-table-error">
            {{ t(rangesValidation.table!, { max: MAX_BONUS_RANGES }) }}
          </small>

          <Button
            :label="t('parameters.ranges.add')"
            icon="pi pi-plus"
            text
            :disabled="ranges.length >= MAX_BONUS_RANGES"
            data-test="range-add"
            @click="addRange"
          />
          <p class="card__help">{{ t('parameters.ranges.rule', { example: formatCurrency(200000) }) }}</p>
        </div>

        <div class="card__fields">
          <div class="field field--wide">
            <label for="ranges-document">{{ t('parameters.document') }}</label>
            <InputText
              id="ranges-document"
              v-model="forms.ranges.document"
              :maxlength="MAX_DOCUMENT_LENGTH"
              :placeholder="t('parameters.documentPlaceholder')"
              :invalid="!!showDocumentError('ranges')"
              :aria-describedby="showDocumentError('ranges') ? 'ranges-document-error' : 'ranges-document-help'"
              fluid
            />
            <small v-if="showDocumentError('ranges')" id="ranges-document-error" class="field-error" role="alert">
              {{ t(documentFieldError('ranges')!) }}
            </small>
            <small v-else id="ranges-document-help" class="field-help">{{ t('parameters.documentHelp') }}</small>
          </div>
        </div>

        <div class="card__actions">
          <Button
            :label="t('parameters.previewAction')"
            icon="pi pi-eye"
            severity="secondary"
            outlined
            :loading="forms.ranges.previewing"
            :disabled="!rangesChanged"
            data-test="ranges-preview"
            @click="preview('ranges')"
          />
          <Button
            :label="t('parameters.ranges.save')"
            icon="pi pi-check"
            :loading="forms.ranges.saving"
            :disabled="!rangesChanged"
            data-test="ranges-save"
            @click="save('ranges')"
          />
          <Button v-if="rangesChanged" :label="t('parameters.discard')" text @click="resetSection('ranges')" />
        </div>

        <ParameterPreviewTable v-if="forms.ranges.preview" :preview="forms.ranges.preview" />

        <Message v-if="forms.ranges.result" :severity="forms.ranges.result.severity" :closable="false" data-test="ranges-result">
          {{ t(forms.ranges.result.key, forms.ranges.result.params ?? {}) }}
          <ul v-if="forms.ranges.apiErrors.length" class="api-errors">
            <li v-for="message in forms.ranges.apiErrors" :key="message">{{ message }}</li>
          </ul>
        </Message>
      </section>

      <p class="params__footer">
        {{ t('parameters.historyHint') }}
        <RouterLink :to="{ name: 'admin-parameter-history' }">{{ t('parameters.historyLink') }}</RouterLink>
      </p>
    </template>
  </div>
</template>

<style scoped>
.params {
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

.params__header h1 {
  font-family: var(--font-heading);
  font-size: 1.6rem;
  color: var(--color-text);
}

.params__header p,
.card__help,
.field-help,
.params__footer {
  color: var(--color-neutral);
}

.params__header p {
  max-width: 70ch;
}

.params__state {
  padding: var(--space-4) 0;
  text-align: center;
  color: var(--color-neutral);
}

.card {
  position: relative;
  background: #fff;
  border: 1px solid #e3e9ea;
  border-radius: var(--radius-md);
  padding: var(--space-3);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
}

.card__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.card__header h2 {
  font-family: var(--font-heading);
  font-size: 1.2rem;
  color: var(--color-primary-dark);
}

.card__help {
  font-size: 0.88rem;
  max-width: 65ch;
}

.card__current {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  background: #f4fafa;
  border: 1px solid #cfe3e4;
  border-radius: var(--radius-md);
  padding: 8px 14px;
  font-size: 0.82rem;
  color: var(--color-neutral);
}

.card__current strong {
  font-family: var(--font-heading);
  font-size: 1.3rem;
  color: var(--color-primary-dark);
}

.card__fields {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 200px;
}

.field--wide {
  flex: 1;
  min-width: 260px;
}

.field label {
  font-weight: 500;
}

.field-error {
  color: var(--color-error);
}

.field-help {
  font-size: 0.85rem;
}

.card__actions {
  display: flex;
  gap: var(--space-1);
  flex-wrap: wrap;
}

.ranges {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  overflow-x: auto;
}

.ranges__table {
  width: 100%;
  border-collapse: collapse;
  min-width: 560px;
}

.ranges__table th {
  text-align: left;
  padding: 8px;
  color: var(--color-neutral);
  font-weight: 600;
  border-bottom: 2px solid #e3e9ea;
}

.ranges__table td {
  padding: 6px 8px;
  vertical-align: top;
  border-bottom: 1px solid #eef1f2;
}

.ranges__table td:first-child {
  padding-top: 14px;
  color: var(--color-neutral);
}

.api-errors {
  margin: 6px 0 0;
  padding-left: 18px;
  font-size: 0.88rem;
}

.params__footer {
  font-size: 0.9rem;
}

.params__footer a {
  color: var(--color-primary);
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
