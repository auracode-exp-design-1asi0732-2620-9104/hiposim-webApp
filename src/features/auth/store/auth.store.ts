import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { agencyNameFor, loginRequest } from '@/features/auth/api/auth.api'
import { sessionStorageApi } from '@/shared/api/session-storage'
import { setUnauthorizedHandler } from '@/shared/api/http'

export interface Session {
  id: string
  email: string
  fullName: string
  role: 'buyer' | 'advisor' | 'admin'
  /** Shown in the top bar; the advisor only sees leads of this agency. */
  companyName: string // empty when the API does not send it yet: the screens show a translated fallback
}

/** Error message of a login with a buyer account. */
export const PORTAL_ROLES_ONLY = 'Only advisors and the platform administrator can use this web app.'

/** First screen after the login for each role. */
export const homeRouteFor = (role: Session['role'] | undefined) => (role === 'admin' ? 'admin-parameters' : 'leads')

function restoreSession(): Session | null {
  const raw = sessionStorageApi.getSession()
  if (!raw || !sessionStorageApi.getToken()) return null
  try {
    return JSON.parse(raw) as Session
  } catch {
    return null
  }
}

export const useAuthStore = defineStore('auth', () => {
  const session = ref<Session | null>(restoreSession())
  const isAuthenticated = computed(() => session.value !== null)
  /** This web app is the advisor portal (US22): a buyer token must not open it. */
  const isAdvisor = computed(() => session.value?.role === 'advisor')
  /** The platform administrator uses the administration screens of the same web app (US09 to US12). */
  const isAdmin = computed(() => session.value?.role === 'admin')

  async function login(email: string, password: string) {
    const response = await loginRequest(email, password)
    const role = response.user.role
    if (role !== 'advisor' && role !== 'admin') {
      throw new Error(PORTAL_ROLES_ONLY)
    }
    const next: Session = {
      id: response.user.id,
      email: response.user.email,
      fullName: response.user.fullName,
      role,
      // The administrator belongs to HipoSim, not to an agency.
      companyName: role === 'admin' ? '' : response.user.agencyName || (await agencyNameFor(response.accessToken)),
    }
    sessionStorageApi.save(response.accessToken, JSON.stringify(next))
    session.value = next
  }

  function logout() {
    sessionStorageApi.clear()
    session.value = null
  }

  // An expired or revoked token (401) ends the session; the router sends the advisor to the login.
  setUnauthorizedHandler(() => {
    logout()
    if (window.location.pathname !== '/login') window.location.assign('/login')
  })

  return { session, isAuthenticated, isAdvisor, isAdmin, login, logout }
})
