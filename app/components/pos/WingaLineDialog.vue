<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import MoneyInput from '@/components/MoneyInput.vue'
import { Button } from '@/components/ui/button'
import HelpTip from '@/components/HelpTip.vue'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { WingaLineInput } from '@/composables/useSales'
import { formatMoney, inputTextToMinor } from '~/utils/money'

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ add: [wingaLine: WingaLineInput] }>()

const { t } = useI18n()
const { vatOn } = useFeatures()
const { quoteSale } = useSales()

const name = ref('')
const quantityText = ref('1')
const priceText = ref('')
const shareText = ref('')

watch(open, (isOpen) => {
  if (!isOpen) return
  name.value = ''
  quantityText.value = '1'
  priceText.value = ''
  shareText.value = ''
})

const quantity = computed(() => {
  const parsedQuantity = Number(quantityText.value)
  return Number.isInteger(parsedQuantity) && parsedQuantity >= 1 && parsedQuantity <= 100000 ? parsedQuantity : null
})
const unitPrice = computed(() => inputTextToMinor(priceText.value))
const wingaShare = computed(() => inputTextToMinor(shareText.value))
const lineTotal = computed(() => (quantity.value && unitPrice.value ? quantity.value * unitPrice.value : 0))
const shareTooHigh = computed(() => (wingaShare.value ?? 0) > lineTotal.value)
const canAdd = computed(() => name.value.trim() !== '' && quantity.value !== null && (unitPrice.value ?? 0) > 0 && wingaShare.value !== null && !Number.isNaN(wingaShare.value) && !shareTooHigh.value)

const typedLine = computed<WingaLineInput>(() => ({ name: name.value.trim() || t('pos.winga.badge'), quantity: quantity.value ?? 0, unit_price: unitPrice.value || 0, winga_share: 0 }))
const includedVat = ref<number | null>(null)
let vatGeneration = 0
const askForVat = useDebounceFn(async (generation: number) => {
  try {
    const lineQuote = await quoteSale([], [typedLine.value])
    if (generation === vatGeneration) includedVat.value = lineQuote.tax_total
  } catch {
    if (generation === vatGeneration) includedVat.value = null
  }
}, 250)
watch(lineTotal, (total) => {
  vatGeneration++
  includedVat.value = vatOn.value ? null : 0
  if (vatOn.value && total > 0) askForVat(vatGeneration)
}, { immediate: true })
const profit = computed(() => (canAdd.value && includedVat.value !== null ? lineTotal.value - includedVat.value - wingaShare.value! : null))

const add = () => {
  if (!canAdd.value) return
  emit('add', { name: name.value.trim(), quantity: quantity.value!, unit_price: unitPrice.value!, winga_share: wingaShare.value! })
  open.value = false
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{{ t('pos.winga.title') }}</DialogTitle>
        <DialogDescription>{{ t('pos.winga.description') }}</DialogDescription>
      </DialogHeader>
      <form class="grid gap-4" @submit.prevent="add">
        <div class="grid gap-1.5">
          <Label for="winga-name">{{ t('pos.winga.name') }}</Label>
          <Input id="winga-name" v-model="name" maxlength="120" :placeholder="t('pos.winga.namePlaceholder')" />
        </div>
        <div class="grid grid-cols-[6rem_1fr] gap-3">
          <div class="grid gap-1.5">
            <Label for="winga-quantity">{{ t('pos.winga.quantity') }}</Label>
            <Input id="winga-quantity" v-model="quantityText" inputmode="numeric" class="tabular-nums" />
          </div>
          <div class="grid gap-1.5">
            <Label for="winga-price">{{ t('pos.winga.price') }}</Label>
            <MoneyInput id="winga-price" v-model="priceText" placeholder="25,000" />
          </div>
        </div>
        <div class="grid gap-1.5">
          <div class="flex items-center gap-1">
            <Label for="winga-share">{{ t('pos.winga.share') }}</Label>
            <HelpTip :title="t('common.help.brkShareTitle')" :text="t('common.help.brkShareText')" />
          </div>
          <MoneyInput id="winga-share" v-model="shareText" :placeholder="t('pos.winga.sharePlaceholder')" />
          <p class="text-xs" :class="shareTooHigh ? 'text-destructive' : 'text-muted-foreground'">
            {{ shareTooHigh ? t('pos.winga.shareTooHigh') : t('pos.winga.shareHelp') }}
          </p>
        </div>
        <div class="rounded-lg bg-muted/60 px-3 py-2 tabular-nums" aria-live="polite">
          <p class="text-sm text-muted-foreground">{{ t('pos.winga.lineTotal', { amount: formatMoney(lineTotal) }) }}</p>
          <p v-if="profit !== null" class="font-semibold" :class="profit < 0 ? 'text-destructive' : ''">
            {{ t(vatOn ? 'pos.winga.profitAfterVat' : 'pos.winga.profit', { amount: formatMoney(profit) }) }}
          </p>
        </div>
        <DialogFooter>
          <Button type="submit" :disabled="!canAdd">{{ t('pos.winga.add') }}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
