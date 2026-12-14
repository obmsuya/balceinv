import { useDebounceFn } from '@vueuse/core'
import { apiErrorMessage, t } from '~/utils/i18n'
import type { CartLine } from '~/composables/useCart'
import type { SaleLine, SaleLineInput, SaleQuote, WingaLineInput } from '~/composables/useSales'

export interface LinePrice {
  amount: number
  isExact: boolean
  quoted: SaleLine | null
  inStock: number | null
}

const quoteDelayMilliseconds = 120

export const useTillQuote = () => {
  const { activeSlot } = useCart()
  const { quoteSale } = useSales()

  const quote = ref<SaleQuote | null>(null)
  const quotedKeys = ref<string[]>([])
  const quotedRequests = ref<string[]>([])
  const quotedWingaRequest = ref('')
  const quotedWithoutVat = ref(false)
  const quoteError = ref('')
  const quoting = ref(false)
  let quoteGeneration = 0

  const lineRequest = (cartLine: CartLine): SaleLineInput => ({
    product_id: cartLine.productId,
    quantity: cartLine.quantity,
    addon_ids: cartLine.addons.map(addon => addon.id),
    ...(cartLine.manualDiscount ? { manual_discount: cartLine.manualDiscount } : {}),
    ...(cartLine.extra ? { extra: cartLine.extra } : {}),
  })
  const cartItems = computed<SaleLineInput[]>(() => activeSlot.value.lines.map(lineRequest))

  const wingaItems = computed<WingaLineInput[]>(() => (activeSlot.value.wingaLines ?? []).map(wingaLine => ({
    name: wingaLine.name,
    quantity: wingaLine.quantity,
    unit_price: wingaLine.unitPrice,
    winga_share: wingaLine.wingaShare,
  })))
  const withoutVat = computed(() => activeSlot.value.withoutVat === true)
  const wingaTotal = computed(() => wingaItems.value.reduce((sum, wingaItem) => sum + wingaItem.quantity * wingaItem.unit_price, 0))

  const quotedByKey = computed(() => {
    const linesByKey = new Map<string, { line: SaleLine, request: string }>()
    quotedKeys.value.forEach((lineKey, lineIndex) => {
      const quotedLine = quote.value?.lines[lineIndex]
      if (quotedLine) linesByKey.set(lineKey, { line: quotedLine, request: quotedRequests.value[lineIndex] ?? '' })
    })
    return linesByKey
  })

  const priceOf = (cartLine: CartLine): LinePrice => {
    const quotedEntry = quotedByKey.value.get(cartLine.key)
    const quotedLine = quotedEntry?.line ?? null
    const inStock = quotedLine?.in_stock ?? null
    if (quotedLine && quotedEntry?.request === JSON.stringify(lineRequest(cartLine))) {
      return { amount: quotedLine.line_total, isExact: true, quoted: quotedLine, inStock }
    }
    if (quotedLine) {
      return { amount: Math.round((quotedLine.line_total / quotedLine.quantity) * cartLine.quantity), isExact: false, quoted: quotedLine, inStock }
    }
    const addonsUnitTotal = cartLine.addons.reduce((sum, addon) => sum + addon.price, 0)
    const extraUnitAmount = cartLine.extra?.kind === 'amount' ? cartLine.extra.value : 0
    return { amount: (cartLine.price + extraUnitAmount + addonsUnitTotal) * cartLine.quantity, isExact: false, quoted: null, inStock }
  }

  const linePrices = computed(() => activeSlot.value.lines.map(priceOf))
  const total = computed(() => linePrices.value.reduce((sum, linePrice) => sum + linePrice.amount, 0) + wingaTotal.value)
  const isExact = computed(() => quote.value !== null
    && quote.value.lines.length === linePrices.value.length
    && quotedWingaRequest.value === JSON.stringify(wingaItems.value)
    && quotedWithoutVat.value === withoutVat.value
    && linePrices.value.every(linePrice => linePrice.isExact))
  const shortLineCount = computed(() => activeSlot.value.lines.filter((cartLine, lineIndex) => {
    const inStock = linePrices.value[lineIndex]?.inStock
    return inStock != null && cartLine.quantity > inStock
  }).length)

  const requestQuote = async (): Promise<void> => {
    const generation = ++quoteGeneration
    const requestedItems = cartItems.value
    const requestedWingaItems = wingaItems.value
    const requestedWithoutVat = withoutVat.value
    const requestedKeys = activeSlot.value.lines.map(cartLine => cartLine.key)
    if (!requestedItems.length && !requestedWingaItems.length) {
      quote.value = null
      quotedKeys.value = []
      quotedRequests.value = []
      quotedWingaRequest.value = ''
      quoteError.value = ''
      quoting.value = false
      return
    }
    quoting.value = true
    try {
      const freshQuote = await quoteSale(requestedItems, requestedWingaItems, requestedWithoutVat)
      if (generation !== quoteGeneration) return
      quote.value = freshQuote
      quotedKeys.value = requestedKeys
      quotedRequests.value = requestedItems.map(requestedItem => JSON.stringify(requestedItem))
      quotedWingaRequest.value = JSON.stringify(requestedWingaItems)
      quotedWithoutVat.value = requestedWithoutVat
      quoteError.value = ''
    } catch (error: any) {
      if (generation !== quoteGeneration) return
      const isOffline = !error?.status && !error?.statusCode
      quoteError.value = isOffline ? t('pos.quote.offline') : apiErrorMessage(error, 'pos.quote.failed')
    } finally {
      if (generation === quoteGeneration) quoting.value = false
    }
  }

  const requestQuoteSoon = useDebounceFn(requestQuote, quoteDelayMilliseconds)

  const settleQuote = async (): Promise<void> => {
    for (let attempt = 0; attempt < 3; attempt++) {
      await requestQuote()
      if (quoteError.value || (isExact.value && !quoting.value)) return
    }
  }

  watch([cartItems, wingaItems, withoutVat], () => {
    quoting.value = true
    requestQuoteSoon()
  }, { deep: true })

  return {
    quote,
    quoteError,
    quoting,
    cartItems,
    wingaItems,
    withoutVat,
    linePrices,
    total,
    isExact,
    shortLineCount,
    requestQuote,
    settleQuote,
  }
}
