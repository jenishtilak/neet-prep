import { useEffect, useRef } from 'react'

export function buzz(pattern: number | number[] = 12) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    // Vibration is optional and blocked in some browsers.
  }
}

export function useSwipe(onLeft: () => void, onRight: () => void, enabled = true) {
  const start = useRef<{ x: number; y: number } | null>(null)
  return {
    onTouchStart: (event: React.TouchEvent) => {
      if (!enabled) return
      const touch = event.changedTouches[0]
      start.current = { x: touch.clientX, y: touch.clientY }
    },
    onTouchEnd: (event: React.TouchEvent) => {
      if (!enabled || !start.current) return
      const touch = event.changedTouches[0]
      const dx = touch.clientX - start.current.x
      const dy = touch.clientY - start.current.y
      start.current = null
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.2) return
      if (dx < 0) onLeft()
      else onRight()
    },
  }
}

export function useArrowKeys(onLeft: () => void, onRight: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return
    function onKey(event: KeyboardEvent) {
      const target = event.target
      if (target instanceof HTMLElement) {
        const tag = target.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        onRight()
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        onLeft()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled, onLeft, onRight])
}
