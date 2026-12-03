<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import Avatar from 'primevue/avatar'
import { useAuthStore } from '@/features/auth/store/auth.store'
import HipoSimLogo from '@/shared/components/HipoSimLogo.vue'
import LanguageSwitcher from '@/shared/components/LanguageSwitcher.vue'

/** Shell of the platform administrator (Administrador de la plataforma, US09 to US12). */
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const { t } = useI18n()

const navItems = [
  { key: 'parameters', icon: 'pi pi-sliders-h', name: 'admin-parameters' },
  { key: 'history', icon: 'pi pi-history', name: 'admin-parameter-history' },
] as const

const initials = computed(() =>
  (auth.session?.fullName ?? 'A')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase(),
)

const menuOpen = ref(false)
const mainEl = ref<HTMLElement | null>(null)

// After each navigation the focus moves to the content, as in the advisor portal.
watch(
  () => route.path,
  async () => {
    menuOpen.value = false
    await nextTick()
    mainEl.value?.focus({ preventScroll: true })
  },
)

function handleLogout() {
  auth.logout()
  router.push({ name: 'login' })
}
</script>

<template>
  <div class="shell">
    <a class="skip-link" href="#admin-content">{{ t('app.skipToContent') }}</a>

    <div v-if="menuOpen" class="overlay" aria-hidden="true" @click="menuOpen = false" />

    <aside id="admin-nav" class="sidebar" :class="{ 'sidebar--open': menuOpen }">
      <div class="sidebar__brand">
        <HipoSimLogo :size="34" />
        <span class="sidebar__brand-sub">{{ t('adminNav.sidebarSub') }}</span>
      </div>

      <nav class="sidebar__nav" :aria-label="t('nav.label')">
        <RouterLink
          v-for="item in navItems"
          :key="item.name"
          :to="{ name: item.name }"
          class="sidebar__link"
          :class="{ 'sidebar__link--active': route.name === item.name }"
        >
          <i :class="item.icon" aria-hidden="true" />
          <span>{{ t(`adminNav.${item.key}`) }}</span>
        </RouterLink>
      </nav>

      <div class="sidebar__footer">
        <button type="button" class="sidebar__logout" @click="handleLogout">
          <i class="pi pi-sign-out" aria-hidden="true" /> {{ t('nav.logout') }}
        </button>
      </div>
    </aside>

    <div class="main">
      <header class="topbar">
        <button
          type="button"
          class="topbar__menu"
          :aria-label="t('nav.openMenu')"
          aria-controls="admin-nav"
          :aria-expanded="menuOpen"
          @click="menuOpen = !menuOpen"
        >
          <i class="pi pi-bars" aria-hidden="true" />
        </button>

        <div class="topbar__actions">
          <LanguageSwitcher />
          <div class="topbar__user">
            <Avatar :label="initials" shape="circle" class="topbar__avatar" aria-hidden="true" />
            <div class="topbar__user-info">
              <strong>{{ auth.session?.fullName }}</strong>
              <span>{{ t('adminNav.role') }}</span>
            </div>
          </div>
        </div>
      </header>

      <main id="admin-content" ref="mainEl" class="content" tabindex="-1">
        <RouterView />
      </main>
    </div>
  </div>
</template>

<style scoped>
.shell {
  display: grid;
  grid-template-columns: 250px 1fr;
  min-height: 100vh;
  background: #f5f7f8;
  color: #1f2933;
}

.sidebar {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-2);
  background: #fff;
  border-right: 1px solid #e3e9ea;
}

.sidebar__brand {
  display: flex;
  flex-direction: column;
  padding: var(--space-1) var(--space-1) var(--space-2);
}

.sidebar__brand-sub {
  font-size: 0.72rem;
  color: #56657a;
  margin: 2px 0 0 46px;
}

.sidebar__nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
}

.sidebar__link {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 14px;
  border-radius: 999px;
  background: #e8f1fb;
  color: var(--color-primary-dark);
  text-decoration: none;
  font-size: 0.88rem;
  font-weight: 600;
}

.sidebar__link i {
  color: var(--color-primary);
}

.sidebar__link:hover {
  background: #d9ebfa;
}

.sidebar__link--active,
.sidebar__link--active i {
  background: var(--color-primary);
  color: #fff;
}

.sidebar__footer {
  border-top: 1px solid #e3e9ea;
  padding-top: var(--space-2);
}

.sidebar__logout {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 14px;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-error);
  font-family: var(--font-body);
  font-size: 0.88rem;
  cursor: pointer;
}

.sidebar__logout:hover {
  background: #eef4f4;
}

.main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.topbar {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  background: #fff;
  border-bottom: 1px solid #e3e9ea;
}

.topbar__menu {
  display: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 1px solid #e3e9ea;
  border-radius: var(--radius-md);
  background: #fff;
  color: var(--color-primary);
  cursor: pointer;
}

.topbar__actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-left: auto;
}

.topbar__user {
  display: flex;
  align-items: center;
  gap: 10px;
}

.topbar__avatar {
  background: var(--color-primary);
  color: #fff;
}

.topbar__user-info {
  display: flex;
  flex-direction: column;
  font-size: 0.82rem;
  line-height: 1.25;
}

.topbar__user-info span {
  color: #56657a;
}

.content {
  flex: 1;
  padding: var(--space-3);
  overflow-y: auto;
}

.content:focus {
  outline: none;
}

.overlay {
  display: none;
}

.skip-link {
  position: absolute;
  left: 8px;
  top: -48px;
  z-index: 100;
  padding: 10px 16px;
  border-radius: 8px;
  background: var(--color-primary);
  color: #fff;
  font-weight: 600;
  text-decoration: none;
}

.skip-link:focus {
  top: 8px;
}

.sidebar__link:focus-visible,
.sidebar__logout:focus-visible,
.topbar__menu:focus-visible {
  outline: 3px solid var(--color-accent);
  outline-offset: 2px;
}

@media (max-width: 900px) {
  .shell {
    grid-template-columns: 1fr;
  }

  .topbar__menu {
    display: inline-flex;
  }

  .sidebar {
    position: fixed;
    inset: 0 auto 0 0;
    width: 260px;
    z-index: 40;
    transform: translateX(-100%);
    transition: transform 0.2s ease;
  }

  .sidebar--open {
    transform: translateX(0);
    box-shadow: 0 0 40px rgba(0, 0, 0, 0.25);
  }

  .overlay {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 30;
    background: rgba(15, 23, 42, 0.45);
  }

  .topbar__user-info {
    display: none;
  }
}
</style>
