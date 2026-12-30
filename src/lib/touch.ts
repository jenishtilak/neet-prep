import { useCallback, useEffect, useRef, useState } from 'react'

export function buzz(pattern: number | number[] = 12) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    // Vibration is optional and blocked in some browsers.
  }
}

export function useSwipe<T extends HTMLElement = HTMLElement>(onLeft: () => void, onRight: () => void, enabled = true) {
  const [node, setNode] = useState<T | null>(null)
  const leftRef = useRef(onLeft)
  const rightRef = useRef(onRight)

  useEffect(() => {
    leftRef.current = onLeft
    rightRef.current = onRight
  }, [onLeft, onRight])

  const ref = useCallback((element: T | null) => {
    setNode(element)
  }, [])

  useEffect(() => {
    if (!node || !enabled) return

    let start: { x: number; y: number } | null = null
    let horizontal = false

    const onStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        start = null
        return
      }
      const touch = event.changedTouches[0]
      start = { x: touch.clientX, y: touch.clientY }
      horizontal = false
    }

    const onMove = (event: TouchEvent) => {
      if (!start || event.touches.length !== 1) return
      const touch = event.changedTouches[0]
      const dx = touch.clientX - start.x
      const dy = touch.clientY - start.y
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        horizontal = true
        if (event.cancelable) event.preventDefault()
      }
    }

    const onEnd = (event: TouchEvent) => {
      if (!start) return
      const touch = event.changedTouches[0]
      const dx = touch.clientX - start.x
      const dy = touch.clientY - start.y
      const wasHorizontal = horizontal
      start = null
      horizontal = false
      if (!wasHorizontal && (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.2)) return
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.2) return
      if (dx < 0) leftRef.current()
      else rightRef.current()
    }

    const onCancel = () => {
      start = null
      horizontal = false
    }

    node.addEventListener('touchstart', onStart, { passive: true })
    node.addEventListener('touchmove', onMove, { passive: false })
    node.addEventListener('touchend', onEnd)
    node.addEventListener('touchcancel', onCancel)
    return () => {
      node.removeEventListener('touchstart', onStart)
      node.removeEventListener('touchmove', onMove)
      node.removeEventListener('touchend', onEnd)
      node.removeEventListener('touchcancel', onCancel)
    }
  }, [enabled, node])

  return ref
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
