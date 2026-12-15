<script setup lang="ts">
import {
  CreditCard,
  ShoppingCart,
  Package,
  Users,
  Shield,
  Bell,
  Settings,
  Boxes,
  FileText,
  BadgePercent,
  Store,
  LayoutDashboard,
  ClipboardList,
  Contact,
  Truck,
  Wallet,
  FileSpreadsheet
} from 'lucide-vue-next';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '~/composables/useAuth';
import { usePermissions } from '~/composables/usePermissions';

interface NavigationItem {
  path: string;
  icon: any;
  label: string;
  resource: string;
  isFeatureOn?: boolean;
  badge?: number;
}

const route = useRoute();
const sidebarCollapsed = useState('sidebar-collapsed', () => false);

const { user, logout } = useAuth();
const { canView } = usePermissions();
const { isCloud, fetchPlatform } = usePlatform();
const { suppliersOn, customersOn, customerOrdersOn, invoicesOn, accountingOn } = useFeatures();

onMounted(fetchPlatform);

const getInitials = (name: string): string => {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
};

watch(() => route.path, () => {
  const isPhoneWidth = window.matchMedia('(max-width: 767px)').matches;
  if (isPhoneWidth) sidebarCollapsed.value = true;
});

const labelFadeClass = computed(() => [
  'transition-opacity duration-200 motion-reduce:transition-none',
  sidebarCollapsed.value ? 'sr-only opacity-0' : 'opacity-100',
]);

const isActive = (path: string): boolean => {
  return route.path === path || route.path.startsWith(path + '/');
};

const navigationItems = computed(() => {
  const operations: NavigationItem[] = [
    { path: '/dashboard', icon: LayoutDashboard, label: t('nav.items.dashboard'), resource: 'reports' },
    { path: '/pos', icon: CreditCard, label: t('nav.items.pos'), resource: 'sales' },
    { path: '/sales', icon: ShoppingCart, label: t('nav.items.sales'), resource: 'sales' },
    { path: '/orders', icon: ClipboardList, label: t('nav.items.orders'), resource: 'orders', isFeatureOn: customerOrdersOn.value },
    { path: '/invoices', icon: FileSpreadsheet, label: t('nav.items.invoices'), resource: 'invoices', isFeatureOn: invoicesOn.value },
    { path: '/customers', icon: Contact, label: t('nav.items.customers'), resource: 'customers', isFeatureOn: customersOn.value },
    { path: '/products', icon: Package, label: t('nav.items.products'), resource: 'products' },
    { path: '/stock', icon: Boxes, label: t('nav.items.stock'), resource: 'stock_movements' },
    { path: '/suppliers', icon: Truck, label: t('nav.items.suppliers'), resource: 'suppliers', isFeatureOn: suppliersOn.value },
    { path: '/discounts', icon: BadgePercent, label: t('nav.items.discounts'), resource: 'discounts' },
  ];

  const management: NavigationItem[] = [
    { path: '/money', icon: Wallet, label: t('nav.items.money'), resource: 'accounting', isFeatureOn: accountingOn.value },
    { path: '/reports', icon: FileText, label: t('nav.items.reports'), resource: 'reports' },
    { path: '/notifications', icon: Bell, label: t('nav.items.notifications'), resource: 'notifications' },
  ];

  const admin: NavigationItem[] = [
    { path: '/shops', icon: Store, label: t('nav.items.shops'), resource: 'shops' },
    { path: '/users', icon: Users, label: t('nav.items.users'), resource: 'users' },
    { path: '/roles', icon: Shield, label: t('nav.items.roles'), resource: 'roles' },
    { path: '/settings', icon: Settings, label: t('nav.items.settings'), resource: 'settings' },
  ];

  const isVisible = (item: NavigationItem) => {
    const isCloudOnly = item.path === '/shops';
    if (isCloudOnly && !isCloud.value) return false;
    if (item.isFeatureOn === false) return false;
    return canView(item.resource);
  };

  return {
    operations: operations.filter(isVisible),
    management: management.filter(isVisible),
    admin: admin.filter(isVisible),
  };
});
</script>

<template>
  <aside
    data-tour="sidebar"
    :class="[
      'fixed left-0 top-16 bottom-0 border-r bg-background transition-[width,translate,box-shadow] duration-200 ease-out motion-reduce:transition-none z-40',
      sidebarCollapsed ? 'w-16 -translate-x-full md:translate-x-0' : 'w-64 shadow-lg md:shadow-none'
    ]"
  >
    <div class="flex flex-col h-full p-3">
      <div class="flex-1 min-h-0 space-y-4 overflow-y-auto overscroll-contain">
        <div v-if="navigationItems.operations.length > 0">
          <p :class="['text-xs font-semibold uppercase text-muted-foreground px-3 mb-2', labelFadeClass]">{{ t('nav.groups.operations') }}</p>
          <NuxtLink
            v-for="item in navigationItems.operations"
            :key="item.path"
            :to="item.path"
            :data-tour="`nav-${item.path.slice(1)}`"
            :class="[
              'w-full flex items-center rounded-md hover:bg-accent transition-colors h-10',
              sidebarCollapsed ? 'justify-center px-2' : 'justify-start px-3',
              isActive(item.path) ? 'bg-accent' : ''
            ]"
          >
            <component :is="item.icon" class="h-4 w-4 shrink-0" :class="{ 'mr-3': !sidebarCollapsed }" />
            <span :class="['text-sm font-medium', labelFadeClass]">{{ item.label }}</span>
            <Badge v-if="item.badge && !sidebarCollapsed" variant="destructive" class="ml-auto">{{ item.badge }}</Badge>
          </NuxtLink>
        </div>

        <Separator v-if="navigationItems.management.length > 0" />

        <div v-if="navigationItems.management.length > 0">
          <p :class="['text-xs font-semibold uppercase text-muted-foreground px-3 mb-2', labelFadeClass]">{{ t('nav.groups.management') }}</p>
          <NuxtLink
            v-for="item in navigationItems.management"
            :key="item.path"
            :to="item.path"
            :data-tour="`nav-${item.path.slice(1)}`"
            :class="[
              'w-full flex items-center rounded-md hover:bg-accent transition-colors h-10',
              sidebarCollapsed ? 'justify-center px-2' : 'justify-start px-3',
              isActive(item.path) ? 'bg-accent' : ''
            ]"
          >
            <component :is="item.icon" class="h-4 w-4 shrink-0" :class="{ 'mr-3': !sidebarCollapsed }" />
            <span :class="['text-sm font-medium', labelFadeClass]">{{ item.label }}</span>
          </NuxtLink>
        </div>

        <Separator v-if="navigationItems.admin.length > 0" />

        <div v-if="navigationItems.admin.length > 0">
          <p :class="['text-xs font-semibold uppercase text-muted-foreground px-3 mb-2', labelFadeClass]">{{ t('nav.groups.admin') }}</p>
          <NuxtLink
            v-for="item in navigationItems.admin"
            :key="item.path"
            :to="item.path"
            :data-tour="`nav-${item.path.slice(1)}`"
            :class="[
              'w-full flex items-center rounded-md hover:bg-accent transition-colors h-10',
              sidebarCollapsed ? 'justify-center px-2' : 'justify-start px-3',
              isActive(item.path) ? 'bg-accent' : ''
            ]"
          >
            <component :is="item.icon" class="h-4 w-4 shrink-0" :class="{ 'mr-3': !sidebarCollapsed }" />
            <span :class="['text-sm font-medium', labelFadeClass]">{{ item.label }}</span>
          </NuxtLink>
        </div>
      </div>

      <div class="pt-3 border-t">
        <div v-if="!sidebarCollapsed" class="flex items-center gap-3 px-3 py-2">
          <Avatar class="h-8 w-8">
            <AvatarFallback class="text-xs">{{ user ? getInitials(user.name) : '?' }}</AvatarFallback>
          </Avatar>
          <div class="flex-1 min-w-0">
            <p class="text-sm font-medium truncate">{{ user?.name }}</p>
            <p class="text-xs text-muted-foreground truncate">{{ user?.role }}</p>
          </div>
        </div>
      </div>
    </div>
  </aside>
</template>