import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import Select from 'primevue/select'
import { mountPlugins } from '@/test-utils'
import { ApiError } from '@/shared/api/http'
import { parameterHistoryApi } from '@/features/admin/api/parameter-history.api'
import ParameterHistoryView from './ParameterHistoryView.vue'

const settle = () => new Promise((resolve) => setTimeout(resolve, 600)) // sample data answers after 250 ms

async function mountView() {
  const { plugins } = mountPlugins()
  const wrapper = mount(ParameterHistoryView, { global: { plugins } })
  await settle()
  return wrapper
}

const rows = (wrapper: Awaited<ReturnType<typeof mountView>>) =>
  wrapper.findAll('tbody tr').map((tr) => tr.findAll('td').map((td) => td.text()))

describe('ParameterHistoryView (US12)', () => {
  afterEach(() => vi.restoreAllMocks())

  it('lists the changes, newest first, with the columns of US12', async () => {
    const wrapper = await mountView()

    expect(wrapper.findAll('th').map((th) => th.text())).toEqual([
      'Date', 'Parameter', 'Previous value', 'New value', 'Changed by', 'Supporting document',
    ])
    const [bonus, rate, first] = rows(wrapper)
    expect(bonus?.[1]).toBe('Good Payer Bonus ranges')
    expect(rate?.slice(1, 4)).toEqual(['Reference rate (TEA)', '8.85%', '9.00%'])
    expect(rate?.[4]).toContain('HipoSim Admin')
    expect(rate?.[5]).toBe('RM N° 001-2026-VIVIENDA')
    expect(first?.[2]).toBe('First value')
    expect(wrapper.text()).toContain('3 changes')
  })

  it('shows each bonus range with its prices and bonus', async () => {
    const wrapper = await mountView()

    const newRanges = wrapper.findAll('tbody tr')[0]!.findAll('td')[3]!.findAll('li').map((li) => li.text())
    expect(newRanges).toHaveLength(3)
    expect(newRanges[0]).toMatch(/0 to .*200,000: .*27,000/)
  })

  it('opens a supporting document that is a link in a new tab', async () => {
    const wrapper = await mountView()

    const link = wrapper.find('tbody a')
    expect(link.attributes('href')).toBe('https://www.mivivienda.com.pe')
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toContain('noopener')
  })

  it('asks the API again with the chosen parameter', async () => {
    const list = vi.spyOn(parameterHistoryApi, 'list')
    const wrapper = await mountView()

    wrapper.findComponent(Select).vm.$emit('update:modelValue', 'annualEffectiveRate')
    await settle()

    expect(list).toHaveBeenLastCalledWith('annualEffectiveRate')
    expect(rows(wrapper).map((row) => row[1])).toEqual(['Reference rate (TEA)', 'Reference rate (TEA)'])
  })

  it('has no edit actions: the history is read-only', async () => {
    const wrapper = await mountView()

    expect(wrapper.find('tbody button').exists()).toBe(false)
    expect(wrapper.find('tbody input').exists()).toBe(false)
  })

  it('shows the empty state when nothing has changed yet', async () => {
    vi.spyOn(parameterHistoryApi, 'list').mockResolvedValue([])
    const wrapper = await mountView()

    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.text()).toContain('There are no changes for this filter yet.')
  })

  it('explains a 403 instead of showing a generic error', async () => {
    vi.spyOn(parameterHistoryApi, 'list').mockRejectedValue(new ApiError(403, 'Forbidden'))
    const wrapper = await mountView()

    expect(wrapper.text()).toContain('Only the platform administrator can see the parameter history.')
    expect(wrapper.text()).not.toContain('Retry')
  })

  it('offers a retry when the history cannot be loaded', async () => {
    const list = vi.spyOn(parameterHistoryApi, 'list').mockRejectedValueOnce(new Error('Network Error'))
    const wrapper = await mountView()

    const retry = wrapper.findAll('button').find((b) => b.text() === 'Retry')
    expect(retry).toBeDefined()
    await retry!.trigger('click')
    await settle()

    expect(list).toHaveBeenCalledTimes(2)
    expect(wrapper.findAll('tbody tr')).toHaveLength(3)
  })
})
