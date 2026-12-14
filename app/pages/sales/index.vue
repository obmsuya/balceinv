<script setup lang="ts">
import { BadgePercent, Receipt, Search, Send, Wallet } from 'lucide-vue-next'
import { useDebounceFn } from '@vueuse/core'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import SaleDetailsDialog from '@/components/sales/SaleDetailsDialog.vue'
import ShopScopeSelect from '@/components/ShopScopeSelect.vue'
import { fiscalStatusLabel, paymentMethodLabel, salePageSize } from '@/composables/useSales'
import { formatMoney } from '~/utils/money'

const { user } = useAuth()
const { t, formatDate, formatNumber } = useI18n()
const { sales, totalSales, totals, loading, fetchSales, fetchTillOptions, sendWaitingToEfd } = useSales()

const localToday = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

const shopScope = ref('')
const searchText = ref('')
const fromDate = ref(localToday())
const toDate = ref(localToday())
const pageOffset = ref(0)
const openSaleId = ref<string | null>(null)
const showDetails = ref(false)
const efdEnabled = ref(false)
const fiscalWaiting = ref(false)
const sendingWaiting = ref(false)

const scopedShopName = computed(() => user.value?.shops.find(shop => shop.id === (shopScope.value || user.value?.shop_id))?.name)
const showsEveryShop = computed(() => shopScope.value === 'all')
const subtitle = computed(() => {
  if (showsEveryShop.value) return t('sales.subtitleAllShops')
  return scopedShopName.value ? t('sales.subtitleShop', { shop: scopedShopName.value }) : t('sales.subtitle')
})

const reload = () => fetchSales({ shop: shopScope.value, searchText: searchText.value.trim(), fromDate: fromDate.value, toDate: toDate.value, offset: pageOffset.value, fiscalWaiting: fiscalWaiting.value })

const reloadFromFirstPage = () => {
  pageOffset.value = 0
  reload()
}

watch(searchText, useDebounceFn(reloadFromFirstPage, 300))
watch([shopScope, fromDate, toDate, fiscalWaiting], reloadFromFirstPage)

const goToPage = (nextOffset: number) => {
  pageOffset.value = Math.max(nextOffset, 0)
  reload()
}

const openSale = (saleId: string) => {
  openSaleId.value = saleId
  showDetails.value = true
}

const formatTime = (isoDate: string): string =>
  formatDate(isoDate, { dateStyle: 'short', timeStyle: 'short' })

const sendWaiting = async () => {
  sendingWaiting.value = true
  await sendWaitingToEfd(true)
  sendingWaiting.value = false
  reload()
}

onMounted(async () => {
  reload()
  efdEnabled.value = (await fetchTillOptions())?.efd_enabled ?? false
})
</script>

<template>
  <div class="container mx-auto flex flex-col gap-6 py-2 sm:px-4 sm:py-6">
    <div class="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ t('sales.title') }}</h1>
        <p class="mt-1 text-muted-foreground">{{ subtitle }}</p>
      </div>
      <ShopScopeSelect v-model="shopScope" />
      <div v-if="efdEnabled" class="flex flex-wrap gap-2">
        <Button :variant="fiscalWaiting ? 'default' : 'outline'" size="sm" :aria-pressed="fiscalWaiting" @click="fiscalWaiting = !fiscalWaiting">
          {{ fiscalStatusLabel('pending') }}
        </Button>
        <Button variant="outline" size="sm" :disabled="sendingWaiting" @click="sendWaiting">
          <Send />
          {{ sendingWaiting ? t('sales.sending') : t('sales.sendWaiting') }}
        </Button>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-3" data-tour="sales-filters">
      <div class="relative sm:col-span-1">
        <Label for="sales-search" class="sr-only">{{ t('sales.receiptNumber') }}</Label>
        <Search class="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
        <Input id="sales-search" v-model="searchText" :placeholder="t('sales.receiptNumber')" class="pl-8" />
      </div>
      <div class="flex items-center gap-2">
        <Label for="sales-from" class="w-14 shrink-0 text-sm text-muted-foreground">{{ t('common.fields.from') }}</Label>
        <Input id="sales-from" v-model="fromDate" type="date" />
      </div>
      <div class="flex items-center gap-2">
        <Label for="sales-to" class="w-14 shrink-0 text-sm text-muted-foreground">{{ t('common.fields.to') }}</Label>
        <Input id="sales-to" v-model="toDate" type="date" />
      </div>
    </div>

    <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Card>
        <CardHeader class="flex flex-row items-center justify-between pb-2">
          <CardTitle class="text-sm font-medium">{{ t('sales.cards.sales') }}</CardTitle>
          <Receipt class="size-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <Skeleton v-if="!totals" class="h-7 w-12" />
          <p v-else class="text-xl font-bold tabular-nums sm:text-2xl">{{ formatNumber(totals.sale_count) }}</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader class="flex flex-row items-center justify-between pb-2">
          <CardTitle class="text-sm font-medium">{{ t('sales.cards.takings') }}</CardTitle>
          <Wallet class="size-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <Skeleton v-if="!totals" class="h-7 w-24" />
          <p v-else class="text-xl font-bold tabular-nums sm:text-2xl">{{ formatMoney(totals.total) }}</p>
          <p v-if="totals?.refund_total" class="text-xs text-muted-foreground tabular-nums">{{ t('sales.refund.cardLine', { amount: formatMoney(totals.refund_total) }) }}</p>
          <p v-if="totals?.brk_total" class="text-xs text-muted-foreground tabular-nums">{{ t('sales.cards.brkLine', { amount: formatMoney(totals.brk_total) }) }}</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader class="flex flex-row items-center justify-between pb-2">
          <CardTitle class="text-sm font-medium">{{ t('sales.cards.taxIncluded') }}</CardTitle>
          <Receipt class="size-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <Skeleton v-if="!totals" class="h-7 w-24" />
          <p v-else class="text-xl font-bold tabular-nums sm:text-2xl">{{ formatMoney(totals.tax_total) }}</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader class="flex flex-row items-center justify-between pb-2">
          <CardTitle class="text-sm font-medium">{{ t('sales.cards.discountsGiven') }}</CardTitle>
          <BadgePercent class="size-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <Skeleton v-if="!totals" class="h-7 w-24" />
          <p v-else class="text-xl font-bold tabular-nums sm:text-2xl">{{ formatMoney(totals.discount_total) }}</p>
        </CardContent>
      </Card>
    </div>

    <Card data-tour="sales-table">
      <CardContent class="flex flex-col gap-4 px-3 sm:px-6">
        <div v-if="loading && !sales.length" class="flex flex-col gap-2">
          <Skeleton v-for="skeletonRow in 5" :key="skeletonRow" class="h-12 w-full" />
        </div>
        <div v-else class="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{{ t('sales.table.receipt') }}</TableHead>
                <TableHead v-if="showsEveryShop">{{ t('sales.table.shop') }}</TableHead>
                <TableHead class="hidden sm:table-cell">{{ t('sales.table.cashier') }}</TableHead>
                <TableHead class="hidden md:table-cell">{{ t('sales.table.paidBy') }}</TableHead>
                <TableHead class="hidden text-right sm:table-cell">{{ t('sales.table.items') }}</TableHead>
                <TableHead class="text-right">{{ t('common.fields.total') }}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="sale in sales" :key="sale.id" class="cursor-pointer" :class="sale.voided_at ? 'text-muted-foreground' : ''" @click="openSale(sale.id)">
                <TableCell>
                  <p class="flex flex-wrap items-center gap-1.5 font-mono text-sm font-medium">
                    {{ sale.receipt_number }}
                    <Badge v-if="sale.voided_at" variant="destructive" class="font-sans font-normal">{{ t('sales.void.badge') }}</Badge>
                    <Badge v-else-if="sale.refunded_total" variant="outline" class="border-amber-500/40 font-sans font-normal text-amber-700 dark:text-amber-400">
                      {{ sale.refunded_total >= sale.total ? t('sales.refund.badge') : t('sales.refund.partBadge', { amount: formatMoney(sale.refunded_total) }) }}
                    </Badge>
                    <Badge v-if="sale.without_vat" variant="outline" class="font-sans font-normal">{{ t('sales.noVatBadge') }}</Badge>
                    <Badge v-if="sale.entered_at" variant="outline" class="border-amber-500/40 font-sans font-normal text-amber-700 dark:text-amber-400">{{ t('sales.enteredLaterBadge') }}</Badge>
                    <Badge v-if="sale.fiscal_status && sale.fiscal_status !== 'sent'" :variant="sale.fiscal_status === 'failed' ? 'destructive' : 'secondary'" class="font-sans font-normal">
                      {{ fiscalStatusLabel(sale.fiscal_status) }}
                    </Badge>
                  </p>
                  <p class="text-xs text-muted-foreground">{{ formatTime(sale.created_at) }}</p>
                </TableCell>
                <TableCell v-if="showsEveryShop" class="text-sm">{{ sale.shop_name }}</TableCell>
                <TableCell class="hidden text-sm sm:table-cell">{{ sale.cashier_name }}</TableCell>
                <TableCell class="hidden md:table-cell">
                  <div class="flex flex-wrap gap-1">
                    <Badge v-for="method in sale.payment_methods" :key="method" variant="outline" class="font-normal">{{ paymentMethodLabel(method) }}</Badge>
                  </div>
                </TableCell>
                <TableCell class="hidden text-right tabular-nums sm:table-cell">{{ sale.unit_count }}</TableCell>
                <TableCell class="text-right font-semibold tabular-nums" :class="sale.voided_at ? 'line-through' : ''">{{ formatMoney(sale.total) }}</TableCell>
              </TableRow>
              <TableRow v-if="!sales.length">
                <TableCell :colspan="showsEveryShop ? 6 : 5" class="h-24 text-center text-muted-foreground">{{ t('sales.table.empty') }}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
        <div v-if="totalSales > salePageSize" class="flex justify-end gap-2">
          <Button variant="outline" size="sm" :disabled="pageOffset === 0 || loading" @click="goToPage(pageOffset - salePageSize)">{{ t('common.pagination.previous') }}</Button>
          <Button variant="outline" size="sm" :disabled="pageOffset + salePageSize >= totalSales || loading" @click="goToPage(pageOffset + salePageSize)">{{ t('common.pagination.next') }}</Button>
        </div>
      </CardContent>
    </Card>

    <SaleDetailsDialog v-model:open="showDetails" :sale-id="openSaleId" @changed="reload" />
  </div>
</template>
