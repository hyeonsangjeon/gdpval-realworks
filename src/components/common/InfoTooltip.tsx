import { useState, useRef, useEffect, useId, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { Info } from 'lucide-react'
import { substituteTaskTotal } from '../../lib/textFormat'

interface InfoTooltipProps {
  content: string
  position?: 'top' | 'bottom' | 'left' | 'right'
  className?: string
  totalTasks?: number
}

const GAP = 8 // px between icon and tooltip
const VIEWPORT_PAD = 16 // px padding from viewport edges

export default function InfoTooltip({ content, position = 'top', className = '', totalTasks }: InfoTooltipProps) {
  const resolvedContent = totalTasks !== undefined ? substituteTaskTotal(content, totalTasks) : content
  const [visible, setVisible] = useState(false)
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const tooltipRef = useRef<HTMLDivElement>(null)
  const byFinger = useRef(false)
  const tooltipId = useId()

  // Compute fixed position relative to viewport
  const computePosition = useCallback(() => {
    if (!triggerRef.current || !tooltipRef.current) return
    const iconRect = triggerRef.current.getBoundingClientRect()
    const tipRect = tooltipRef.current.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight

    const iconCenterX = iconRect.left + iconRect.width / 2
    const iconCenterY = iconRect.top + iconRect.height / 2

    let top: number
    let left: number

    // Decide vertical direction: prefer requested, fallback if no space
    let dir = position
    if (dir === 'top' && iconRect.top - tipRect.height - GAP < 0) dir = 'bottom'
    if (dir === 'bottom' && iconRect.bottom + tipRect.height + GAP > vh) dir = 'top'
    if (dir === 'left' && iconRect.left - tipRect.width - GAP < 0) dir = 'right'
    if (dir === 'right' && iconRect.right + tipRect.width + GAP > vw) dir = 'left'

    switch (dir) {
      case 'top':
        top = iconRect.top - tipRect.height - GAP
        left = iconCenterX - tipRect.width / 2
        break
      case 'bottom':
        top = iconRect.bottom + GAP
        left = iconCenterX - tipRect.width / 2
        break
      case 'left':
        top = iconCenterY - tipRect.height / 2
        left = iconRect.left - tipRect.width - GAP
        break
      case 'right':
        top = iconCenterY - tipRect.height / 2
        left = iconRect.right + GAP
        break
    }

    // Clamp horizontal to viewport bounds
    left = Math.max(VIEWPORT_PAD, Math.min(left, vw - tipRect.width - VIEWPORT_PAD))
    // Clamp vertical to viewport bounds
    top = Math.max(VIEWPORT_PAD, Math.min(top, vh - tipRect.height - VIEWPORT_PAD))

    setCoords({ top, left })
  }, [position])

  // Recompute on visible / scroll / resize
  useEffect(() => {
    if (!visible) {
      setCoords(null)
      return
    }
    // Use rAF so the tooltip is rendered (invisible) first, then we measure
    const frame = requestAnimationFrame(() => computePosition())
    window.addEventListener('scroll', computePosition, true)
    window.addEventListener('resize', computePosition)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', computePosition, true)
      window.removeEventListener('resize', computePosition)
    }
  }, [visible, computePosition])

  // A tap anywhere else closes it.
  useEffect(() => {
    if (!visible) return
    const elsewhere = (event: globalThis.PointerEvent) => { if (!triggerRef.current?.contains(event.target as Node)) setVisible(false) }
    document.addEventListener('pointerdown', elsewhere)
    return () => document.removeEventListener('pointerdown', elsewhere)
  }, [visible])

  // It is drawn unseen first, and fades in once it has its place. Clicks go through it.
  const tooltipContent = visible && (
    <div
      ref={tooltipRef}
      id={tooltipId}
      role="tooltip"
      className={`pointer-events-none fixed z-50 min-w-[200px] max-w-[calc(100vw-32px)] whitespace-normal rounded-lg border border-dash-border bg-dash-card px-3 py-2 text-[13px] normal-case leading-relaxed tracking-normal text-dash-text shadow-lg motion-safe:transition-opacity [overflow-wrap:break-word] sm:max-w-[280px] ${coords ? 'opacity-100' : 'opacity-0'}`}
      style={coords ?? { top: -9999, left: -9999 }}
    >
      {resolvedContent}
    </div>
  )

  return (
    <button
      type="button"
      ref={triggerRef}
      className={`relative inline-flex items-center ${className}`}
      onPointerDown={(e) => { byFinger.current = e.pointerType !== 'mouse' }}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setVisible(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setVisible(false)}
      // With the keyboard: open on focus, Escape closes. A tap focuses as well, but is not `:focus-visible`, so it only toggles.
      onFocus={(e) => e.currentTarget.matches(':focus-visible') && setVisible(true)}
      onBlur={() => setVisible(false)}
      onKeyDown={(e) => { byFinger.current = false; if (e.key === 'Escape') setVisible(false) }}
      // What stands around it may be a link or a card that opens something.
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (byFinger.current) setVisible((v) => !v)
      }}
      aria-label={resolvedContent}
      style={{ minWidth: 20, minHeight: 20, padding: 2, cursor: 'help' }}
    >
      <Info className="w-3.5 h-3.5 text-dash-text-muted hover:text-dash-text-secondary transition-colors cursor-help flex-shrink-0" aria-hidden />
      {typeof document !== 'undefined' ? createPortal(tooltipContent, document.body) : null}
    </button>
  )
}
