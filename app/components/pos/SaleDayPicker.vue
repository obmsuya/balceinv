<script setup lang="ts">
import { CalendarDays } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { calendarDay, localDateText } from '@/composables/useSuppliers'
import { formatDate } from '~/utils/i18n'

const saleDay = defineModel<string>({ required: true })

const { t } = useI18n()

const open = ref(false)
const dayText = ref('')
const today = ref(localDateText())

watch(open, (isOpen) => {
  if (!isOpen) return
  today.value = localDateText()
  dayText.value = saleDay.value || today.value
})

const isUsableDay = computed(() => dayText.value !== '' && dayText.value <= today.value)

const useDay = (chosenDay: string) => {
  saleDay.value = chosenDay === today.value ? '' : chosenDay
  open.value = false
}
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <button
        type="button"
        class="flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm"
        :class="saleDay ? 'border-amber-500 bg-amber-500/15 font-medium text-amber-800 dark:text-amber-300' : 'border-dashed text-muted-foreground hover:bg-muted hover:text-foreground'"
        :title="t('pos.saleDay.choose')"
      >
        <CalendarDays class="size-4 shrink-0" />
        {{ saleDay ? formatDate(calendarDay(saleDay)) : t('pos.saleDay.today') }}
      </button>
    </PopoverTrigger>
    <PopoverContent align="start" class="w-72">
      <form class="flex flex-col gap-3" @submit.prevent="isUsableDay && useDay(dayText)">
        <div class="flex flex-col gap-1.5">
          <Label for="sale-day">{{ t('pos.saleDay.label') }}</Label>
          <Input id="sale-day" v-model="dayText" type="date" :max="today" />
          <p class="text-xs text-muted-foreground">{{ t('pos.saleDay.help') }}</p>
        </div>
        <div class="flex justify-end gap-2">
          <Button v-if="saleDay" type="button" variant="outline" size="sm" @click="useDay(today)">{{ t('pos.saleDay.backToToday') }}</Button>
          <Button type="submit" size="sm" :disabled="!isUsableDay">{{ t('pos.saleDay.use') }}</Button>
        </div>
      </form>
    </PopoverContent>
  </Popover>
</template>
