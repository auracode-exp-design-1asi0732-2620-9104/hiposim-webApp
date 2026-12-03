import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import InputNumber from 'primevue/inputnumber'
import InputText from 'primevue/inputtext'
import { mountPlugins } from '@/test-utils'
import { ApiError } from '@/shared/api/http'
import { parametersApi } from '@/features/admin/api/parameters.api'
import { parametersMock } from '@/features/admin/api/parameters.mock'
import ParametersView from './ParametersView.vue'

const settle = () => new Promise((resolve) => setTimeout(resolve, 600)) // sample data answers after 250 ms

async function mountView() {
  const { plugins, router } = mountPlugins()
  router.addRoute({ path: '/admin/historial-parametros', name: 'admin-parameter-history', component: { template: '<div />' } })
  const wrapper = mount(ParametersView, { global: { plugins } })
  await settle()
  return wrapper
}

const inputs = (wrapper: VueWrapper) => wrapper.findAllComponents(InputNumber)
const rateInput = (wrapper: VueWrapper) => inputs(wrapper)[0]!
/** The three inputs of a bonus range: minimum, maximum and bonus. */
const rangeInputs = (wrapper: VueWrapper, row: number) => inputs(wrapper).slice(1 + row * 3, 4 + row * 3)
const documentInput = (wrapper: VueWrapper, section: 'rate' | 'ranges') =>
  wrapper.findAllComponents(InputText).find((input) => input.attributes('id') === `${section}-document`)!

async function setNumber(input: VueWrapper, value: number | null) {
  input.vm.$emit('update:modelValue', value)
  await settle()
}

const click = async (wrapper: VueWrapper, test: string) => {
  await wrapper.find(`[data-test="${test}"]`).trigger('click')
  await settle()
}

describe('ParametersView (US09, US10, US11)', () => {
  beforeEach(() => parametersMock.reset())
  afterEach(() => vi.restoreAllMocks())

  it('shows the values in force: the TEA and the three bonus ranges', async () => {
    const wrapper = await mountView()

    expect(wrapper.find('[data-test="current-rate"]').text()).toBe('8.85%')
    expect(wrapper.findAll('[data-test="range-row"]')).toHaveLength(3)
    expect(wrapper.text()).toContain('Reference value, not changed yet')
  })

  it('keeps preview and save off until a value changes', async () => {
    const wrapper = await mountView()

    expect(wrapper.find('[data-test="rate-save"]').attributes('disabled')).toBeDefined()
    expect(wrapper.find('[data-test="rate-preview"]').attributes('disabled')).toBeDefined()

    await setNumber(rateInput(wrapper), 9.5)
    expect(wrapper.find('[data-test="rate-save"]').attributes('disabled')).toBeUndefined()
  })

  it('previews the standard simulation with the new rate without saving it (US11)', async () => {
    const update = vi.spyOn(parametersApi, 'updateRate')
    const wrapper = await mountView()

    await setNumber(rateInput(wrapper), 9.5)
    await click(wrapper, 'rate-preview')

    const cells = wrapper.findAll('.preview tbody tr')[0]!.findAll('td').map((td) => td.text())
    expect(cells).toEqual(['8.85%', '9.50%', '+0.65%'])
    // The document is only needed to save, so the preview does not mark it.
    expect(wrapper.text()).not.toContain('Enter the supporting document')
    const installment = wrapper.findAll('.preview tbody tr')[3]!.findAll('td').map((td) => td.text())
    expect(installment[2]).toMatch(/^\+/)
    expect(wrapper.text()).toContain('nothing has been saved')
    expect(update).not.toHaveBeenCalled()
    expect(wrapper.find('[data-test="current-rate"]').text()).toBe('8.85%')
  })

  it('does not save the rate without a supporting document (US12)', async () => {
    const update = vi.spyOn(parametersApi, 'updateRate')
    const wrapper = await mountView()

    await setNumber(rateInput(wrapper), 9.5)
    await click(wrapper, 'rate-save')

    expect(update).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Enter the supporting document')
  })

  it('rejects a rate of 0% before calling the API', async () => {
    const preview = vi.spyOn(parametersApi, 'preview')
    const wrapper = await mountView()

    await setNumber(rateInput(wrapper), 0)
    await click(wrapper, 'rate-preview')

    expect(preview).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('The rate must be greater than 0% and at most 100%.')
  })

  it('saves the new rate as a fraction with its document and shows when it applies (US09)', async () => {
    const update = vi.spyOn(parametersApi, 'updateRate')
    const wrapper = await mountView()

    await setNumber(rateInput(wrapper), 9.5)
    await documentInput(wrapper, 'rate').setValue('RM N° 010-2026-VIVIENDA')
    await click(wrapper, 'rate-save')

    expect(update).toHaveBeenCalledWith(0.095, 'RM N° 010-2026-VIVIENDA')
    expect(wrapper.find('[data-test="current-rate"]').text()).toBe('9.50%')
    expect(wrapper.find('[data-test="rate-result"]').text()).toContain('The new rate was saved and applies since')
  })

  it('shows the field messages of a 400 from the API', async () => {
    vi.spyOn(parametersApi, 'updateRate').mockRejectedValue(
      Object.assign(new Error('Bad Request'), {
        isAxiosError: true,
        response: { status: 400, data: { errors: { supportingDocument: ['supportingDocument is required.'] } } },
      }),
    )
    const wrapper = await mountView()

    await setNumber(rateInput(wrapper), 9.5)
    await documentInput(wrapper, 'rate').setValue('RM 010')
    await click(wrapper, 'rate-save')

    const result = wrapper.find('[data-test="rate-result"]').text()
    expect(result).toContain('The API did not accept the values. Nothing was changed.')
    expect(result).toContain('supportingDocument is required.')
  })

  it('explains a 403 for an account that is not the administrator', async () => {
    vi.spyOn(parametersApi, 'preview').mockRejectedValue(new ApiError(403, 'Forbidden'))
    const wrapper = await mountView()

    await setNumber(rateInput(wrapper), 9.5)
    await click(wrapper, 'rate-preview')

    expect(wrapper.text()).toContain('Only the platform administrator can change the financial parameters.')
  })

  it('flags two bonus ranges that overlap (US10)', async () => {
    const update = vi.spyOn(parametersApi, 'updateBonusRanges')
    const wrapper = await mountView()

    await setNumber(rangeInputs(wrapper, 1)[0]!, 150000)
    await documentInput(wrapper, 'ranges').setValue('Resolución 2026')
    await click(wrapper, 'ranges-save')

    expect(update).not.toHaveBeenCalled()
    expect(wrapper.find('[data-test="ranges-table-error"]').text()).toContain('cannot overlap')
  })

  it('previews and saves a new bonus amount for the range of the standard property (US10, US11)', async () => {
    const update = vi.spyOn(parametersApi, 'updateBonusRanges')
    const wrapper = await mountView()

    await setNumber(rangeInputs(wrapper, 1)[2]!, 20000)
    await click(wrapper, 'ranges-preview')

    const bonus = wrapper.findAll('.preview tbody tr')[1]!.findAll('td').map((td) => td.text())
    expect(bonus[0]).toMatch(/18,200/)
    expect(bonus[1]).toMatch(/20,000/)

    await documentInput(wrapper, 'ranges').setValue('Resolución 2026')
    await click(wrapper, 'ranges-save')

    expect(update).toHaveBeenCalledWith(
      [
        { minPrice: 0, maxPrice: 200000, bonus: 26400 },
        { minPrice: 200000, maxPrice: 300000, bonus: 20000 },
        { minPrice: 300000, maxPrice: 400000, bonus: 10000 },
      ],
      'Resolución 2026',
    )
    expect(wrapper.find('[data-test="ranges-result"]').text()).toContain('The new ranges were saved')
  })

  it('adds a range that starts where the last one ends', async () => {
    const wrapper = await mountView()

    await click(wrapper, 'range-add')

    expect(wrapper.findAll('[data-test="range-row"]')).toHaveLength(4)
    expect(rangeInputs(wrapper, 3)[0]!.props('modelValue')).toBe(400000)
  })

  it('offers a retry when the parameters cannot be loaded', async () => {
    const get = vi.spyOn(parametersApi, 'get').mockRejectedValueOnce(new Error('Network Error'))
    const wrapper = await mountView()

    expect(wrapper.text()).toContain('We could not load the parameters.')
    await wrapper.findAll('button').find((b) => b.text() === 'Retry')!.trigger('click')
    await settle()

    expect(get).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[data-test="current-rate"]').exists()).toBe(true)
  })
})
