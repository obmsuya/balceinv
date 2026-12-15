import type { MaybeRefOrGetter } from 'vue'
import { TransitionPresets, usePreferredReducedMotion, useTransition } from '@vueuse/core'

const countUpMilliseconds = 500

export const useCountUp = (target: MaybeRefOrGetter<number>) => {
  const reducedMotion = usePreferredReducedMotion()
  const shownValue = useTransition(() => toValue(target), {
    duration: countUpMilliseconds,
    transition: TransitionPresets.easeOutCubic,
    disabled: computed(() => reducedMotion.value === 'reduce'),
  })
  return computed(() => Math.round(shownValue.value))
}
