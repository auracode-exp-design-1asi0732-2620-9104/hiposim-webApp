import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { sessionStorageApi } from '@/shared/api/session-storage'
import type { Session } from '@/features/auth/store/auth.store'

function signIn(role: Session['role']) {
  const session: Session = { id: 'u1', email: 'user@example.com', fullName: 'Test user', role, companyName: '' }
  sessionStorageApi.save('header.payload.signature', JSON.stringify(session))
}

/** A fresh router and store per test, so each one reads the session saved by signIn. */
async function freshRouter() {
  setActivePinia(createPinia())
  const { default: router } = await import('./index')
  return router
}

describe('router guard by role', () => {
  beforeEach(() => {
    sessionStorageApi.clear()
    vi.resetModules()
  })

  it('opens the parameter history (US12) for the platform administrator', async () => {
    signIn('admin')
    const router = await freshRouter()

    await router.push('/admin/historial-parametros')

    expect(router.currentRoute.value.name).toBe('admin-parameter-history')
  })

  it('opens the parameters (US09 to US11) as the home of the administrator', async () => {
    signIn('admin')
    const router = await freshRouter()

    await router.push('/admin')
    expect(router.currentRoute.value.name).toBe('admin-parameters')

    await router.push('/login')
    expect(router.currentRoute.value.name).toBe('admin-parameters')
  })

  it.each(['advisor', 'buyer'] as const)('closes the session of a %s that opens the parameters', async (role) => {
    signIn(role)
    const router = await freshRouter()

    await router.push('/admin/parametros')

    expect(router.currentRoute.value.name).toBe('login')
    expect(sessionStorageApi.getToken()).toBeNull()
  })

  it.each(['advisor', 'buyer'] as const)('closes the session of a %s that opens the parameter history', async (role) => {
    signIn(role)
    const router = await freshRouter()

    await router.push('/admin/historial-parametros')

    expect(router.currentRoute.value.name).toBe('login')
    expect(sessionStorageApi.getToken()).toBeNull()
  })

  it('sends a visitor without a session to the login', async () => {
    const router = await freshRouter()

    await router.push('/admin/historial-parametros')

    expect(router.currentRoute.value.name).toBe('login')
  })

  it('keeps the advisor portal closed to the administrator', async () => {
    signIn('admin')
    const router = await freshRouter()

    await router.push('/leads')

    expect(router.currentRoute.value.name).toBe('login')
  })
})
