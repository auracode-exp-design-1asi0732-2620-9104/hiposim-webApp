import { describe, expect, it } from 'vitest'
import { changeFromApi, valueFromApi, type ApiParameterChange } from './parameter-history.mapper'

// Same answer the API gives (GET /api/admin/parameters/history, US12).
const rateChange: ApiParameterChange = {
  id: 'ef810879-3304-422c-b43e-2fab3eb35696',
  parameterKey: 'annualEffectiveRate',
  previousValue: 0.0885,
  newValue: 0.09,
  changedBy: { id: '8dc291a5-e3c0-4ddd-b065-34c5bc9cfdb8', fullName: 'HipoSim Admin', email: 'admin.demo@hiposim.test' },
  changedAt: '2026-11-28T14:05:00+00:00',
  supportingDocument: 'RM N° 001-2026-VIVIENDA',
}

describe('parameter history mapper', () => {
  it('maps a change of the reference rate', () => {
    expect(changeFromApi(rateChange)).toEqual({
      id: rateChange.id,
      parameterKey: 'annualEffectiveRate',
      previousValue: { kind: 'rate', rate: 0.0885 },
      newValue: { kind: 'rate', rate: 0.09 },
      changedBy: { fullName: 'HipoSim Admin', email: 'admin.demo@hiposim.test' },
      changedAtUtc: '2026-11-28T14:05:00+00:00',
      supportingDocument: 'RM N° 001-2026-VIVIENDA',
    })
  })

  it('keeps a null previous value for the first value of a parameter', () => {
    expect(changeFromApi({ ...rateChange, previousValue: null }).previousValue).toBeNull()
  })

  it('reads the Bono del Buen Pagador ranges', () => {
    const ranges = [
      { minPrice: 0, maxPrice: 200000, bonus: 26400 },
      { minPrice: 200000, maxPrice: 300000, bonus: 18200 },
    ]
    expect(valueFromApi('goodPayerBonusRanges', ranges)).toEqual({ kind: 'bonusRanges', ranges })
  })

  it('shows a value with an unknown shape as its JSON text instead of dropping it', () => {
    expect(valueFromApi('annualEffectiveRate', '9%')).toEqual({ kind: 'raw', text: '"9%"' })
    expect(valueFromApi('goodPayerBonusRanges', [{ minPrice: 0 }])).toEqual({ kind: 'raw', text: '[{"minPrice":0}]' })
    expect(valueFromApi('otherParameter', 3)).toEqual({ kind: 'raw', text: '3' })
  })
})
