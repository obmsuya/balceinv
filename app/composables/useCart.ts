import type { ManualDiscount } from '~/composables/useSales'

export interface CartAddon {
  id: string
  name: string
  price: number
}

export interface CartLine {
  key: string
  productId: string
  name: string
  variantLabel: string
  sku: string
  unit: string
  price: number
  quantity: number
  addons: CartAddon[]
  manualDiscount?: ManualDiscount | null
  extra?: ManualDiscount | null
}

export interface CartWingaLine {
  key: string
  name: string
  quantity: number
  unitPrice: number
  wingaShare: number
}

export interface CartCustomer {
  id: string
  name: string
  phone: string | null
}

export interface CartSlot {
  lines: CartLine[]
  wingaLines?: CartWingaLine[]
  clientRef: string | null
  note: string
  customer?: CartCustomer | null
  withoutVat?: boolean
}

export const cartSlotCount = 3

const emptySlot = (): CartSlot => ({ lines: [], clientRef: null, note: '', customer: null })

const storageKeyFor = (shopId: string | null | undefined) => `balce:pos-carts:v2:${shopId ?? 'none'}`
const lineDiscountStorageKeyFor = (shopId: string | null | undefined) => `balce:pos-carts:${shopId ?? 'none'}`

// ponytail: carts held before v2.0.17 stored a TZS discount for the whole line; this turns it into a discount each, once. Remove it once every till has opened on v2.0.17.
const withDiscountEach = (heldSlots: CartSlot[]): CartSlot[] => heldSlots.map(heldSlot => ({
  ...heldSlot,
  lines: heldSlot.lines.map(cartLine => cartLine.manualDiscount?.kind === 'amount'
    ? { ...cartLine, manualDiscount: { kind: 'amount' as const, value: Math.max(Math.round(cartLine.manualDiscount.value / cartLine.quantity), 1) } }
    : cartLine),
}))

const readSlots = (shopId: string | null | undefined): CartSlot[] => {
  try {
    const storedSlots = JSON.parse(localStorage.getItem(storageKeyFor(shopId)) ?? 'null')
    if (Array.isArray(storedSlots) && storedSlots.length === cartSlotCount) return storedSlots
    const lineDiscountSlots = JSON.parse(localStorage.getItem(lineDiscountStorageKeyFor(shopId)) ?? 'null')
    localStorage.removeItem(lineDiscountStorageKeyFor(shopId))
    if (Array.isArray(lineDiscountSlots) && lineDiscountSlots.length === cartSlotCount) return withDiscountEach(lineDiscountSlots)
  } catch {
  }
  return Array.from({ length: cartSlotCount }, emptySlot)
}

export const randomReference = (): string => {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const randomBytes = crypto.getRandomValues(new Uint8Array(16))
  randomBytes[6] = (randomBytes[6]! & 0x0f) | 0x40
  randomBytes[8] = (randomBytes[8]! & 0x3f) | 0x80
  const hex = [...randomBytes].map(randomByte => randomByte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

const lineKeyFor = (productId: string, addons: CartAddon[]) =>
  [productId, ...addons.map(addon => addon.id).sort()].join('+')

export const useCart = () => {
  const { user } = useAuth()
  const storageKey = computed(() => storageKeyFor(user.value?.shop_id))

  const slots = useState<CartSlot[]>('pos:slots', () => Array.from({ length: cartSlotCount }, emptySlot))
  const activeSlotIndex = useState<number>('pos:active-slot', () => 0)
  const lastAddedKey = useState<string | null>('pos:last-added', () => null)
  const selectedKey = useState<string | null>('pos:selected-line', () => null)
  const numpadBuffer = useState<string>('pos:numpad-buffer', () => '')
  const saleDay = useState<string>('pos:sale-day', () => '')

  const activeSlot = computed(() => slots.value[activeSlotIndex.value]!)
  const unitsIn = (slot: CartSlot) => slot.lines.reduce((sum, line) => sum + line.quantity, 0)
    + (slot.wingaLines ?? []).reduce((sum, wingaLine) => sum + wingaLine.quantity, 0)
  const unitCount = computed(() => unitsIn(activeSlot.value))
  const slotUnitCounts = computed(() => slots.value.map(unitsIn))

  const loadCarts = () => {
    slots.value = readSlots(user.value?.shop_id)
  }

  const persist = () => {
    try {
      localStorage.setItem(storageKey.value, JSON.stringify(slots.value))
    } catch {
    }
  }

  const touch = () => {
    activeSlot.value.clientRef = null
    persist()
  }

  const addLine = (line: Omit<CartLine, 'key' | 'quantity'>, quantity: number) => {
    const key = lineKeyFor(line.productId, line.addons)
    const existingLine = activeSlot.value.lines.find(cartLine => cartLine.key === key)
    if (existingLine) existingLine.quantity = Math.min(existingLine.quantity + quantity, 100000)
    else activeSlot.value.lines.push({ ...line, key, quantity })
    lastAddedKey.value = key
    touch()
  }

  const setQuantity = (key: string, quantity: number) => {
    const cartLine = activeSlot.value.lines.find(line => line.key === key)
    if (!cartLine) return
    if (quantity <= 0) {
      activeSlot.value.lines = activeSlot.value.lines.filter(line => line.key !== key)
      if (selectedKey.value === key) selectedKey.value = null
    } else cartLine.quantity = Math.min(Math.floor(quantity), 100000)
    touch()
  }

  const setLineDiscount = (key: string, manualDiscount: ManualDiscount | null) => {
    const cartLine = activeSlot.value.lines.find(line => line.key === key)
    if (!cartLine) return
    cartLine.manualDiscount = manualDiscount
    touch()
  }

  const setLineExtra = (key: string, extra: ManualDiscount | null) => {
    const cartLine = activeSlot.value.lines.find(line => line.key === key)
    if (!cartLine) return
    cartLine.extra = extra
    touch()
  }

  const addWingaLine = (wingaLine: Omit<CartWingaLine, 'key'>) => {
    activeSlot.value.wingaLines = [...(activeSlot.value.wingaLines ?? []), { ...wingaLine, key: randomReference() }]
    touch()
  }

  const removeWingaLine = (key: string) => {
    activeSlot.value.wingaLines = (activeSlot.value.wingaLines ?? []).filter(wingaLine => wingaLine.key !== key)
    touch()
  }

  const clearActive = (): CartSlot => {
    const clearedSlot = activeSlot.value
    slots.value[activeSlotIndex.value] = emptySlot()
    selectedKey.value = null
    persist()
    return clearedSlot
  }

  const restoreSlot = (slotIndex: number, slot: CartSlot) => {
    slots.value[slotIndex] = slot
    persist()
  }

  const setNote = (note: string) => {
    activeSlot.value.note = note
    touch()
  }

  const setCustomer = (customer: CartCustomer | null) => {
    activeSlot.value.customer = customer
    touch()
  }

  const setWithoutVat = (isWithoutVat: boolean) => {
    activeSlot.value.withoutVat = isWithoutVat
    activeSlot.value.clientRef = null
    persist()
  }

  const setSaleDay = (chosenDay: string) => {
    saleDay.value = chosenDay
    for (const slot of slots.value) slot.clientRef = null
    persist()
  }

  const selectSlot = (slotIndex: number) => {
    activeSlotIndex.value = slotIndex
    selectedKey.value = null
  }

  const takeMultiplier = (): number => {
    const typedQuantity = Number(numpadBuffer.value)
    numpadBuffer.value = ''
    return Number.isInteger(typedQuantity) && typedQuantity > 0 ? Math.min(typedQuantity, 100000) : 1
  }

  const checkoutReference = (): string => {
    if (!activeSlot.value.clientRef) {
      activeSlot.value.clientRef = randomReference()
      persist()
    }
    return activeSlot.value.clientRef
  }

  return {
    slots,
    activeSlotIndex,
    activeSlot,
    lastAddedKey,
    selectedKey,
    numpadBuffer,
    saleDay,
    unitCount,
    slotUnitCounts,
    loadCarts,
    persist,
    addLine,
    setQuantity,
    setLineDiscount,
    setLineExtra,
    addWingaLine,
    removeWingaLine,
    clearActive,
    restoreSlot,
    setNote,
    setCustomer,
    setSaleDay,
    setWithoutVat,
    selectSlot,
    takeMultiplier,
    checkoutReference,
  }
}
