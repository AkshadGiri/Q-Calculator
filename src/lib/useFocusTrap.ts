import { useEffect, type RefObject } from 'react'

/** Keeps Tab inside an open dialog, closes it on Escape, and returns focus afterwards. */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, onClose: () => void) {
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const root = ref.current!
    const items = () => [...root.querySelectorAll<HTMLElement>('button:not(:disabled),input,a[href]')].filter((e) => e.tabIndex >= 0)
    ;(root.querySelector<HTMLElement>('[data-autofocus]') ?? items()[0])?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose() }
      if (e.key !== 'Tab') return
      const list = items()
      const edge = e.shiftKey ? list[0] : list.at(-1)
      if (document.activeElement === edge || !root.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? list.at(-1) : list[0])?.focus() }
    }
    root.addEventListener('keydown', onKey)
    return () => { root.removeEventListener('keydown', onKey); before?.focus({ preventScroll: true }) }
    // The dialog is mounted once per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}
