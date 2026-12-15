import type { Ref } from 'vue'
import { usePreferredReducedMotion } from '@vueuse/core'

const glideMilliseconds = 300

const rowsIn = (container: HTMLElement | null) =>
  [...(container?.querySelectorAll<HTMLElement>('tr[data-row-id]') ?? [])]

export const useRowGlide = (container: Ref<HTMLElement | null>, rowOrder: () => string) => {
  const reducedMotion = usePreferredReducedMotion()
  let rowTopsBeforeChange = new Map<string, number>()

  watch(rowOrder, () => {
    rowTopsBeforeChange = new Map(rowsIn(container.value).map(row => [row.dataset.rowId!, row.getBoundingClientRect().top]))
  }, { flush: 'pre' })

  watch(rowOrder, () => {
    if (reducedMotion.value === 'reduce') return
    for (const row of rowsIn(container.value)) {
      const topBeforeChange = rowTopsBeforeChange.get(row.dataset.rowId!)
      if (topBeforeChange === undefined) continue
      row.getAnimations().forEach(animation => animation.cancel())
      const distance = topBeforeChange - row.getBoundingClientRect().top
      if (Math.abs(distance) < 1) continue
      row.animate(
        [{ transform: `translateY(${distance}px)` }, { transform: 'none' }],
        { duration: glideMilliseconds, easing: 'ease-out' },
      )
    }
  }, { flush: 'post' })
}
