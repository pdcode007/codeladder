'use client'

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type MouseEvent,
  type ReactNode,
} from 'react'

import { GlassLayer, type GlassMaterial, type GlassOptics } from './glass-layer'

export type GlassInputSize = 'sm' | 'md' | 'lg'

export type GlassInputProps = {
  size?: GlassInputSize
  start?: ReactNode
  end?: ReactNode
  clearable?: boolean
  clearLabel?: string
  shake?: boolean
  material?: GlassMaterial
  tint?: number
  blur?: number
  optics?: GlassOptics
  className?: string
  inputClassName?: string
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
} & Omit<ComponentPropsWithoutRef<'input'>, 'className' | 'size' | 'value' | 'defaultValue' | 'onChange'>

const sizes: Record<GlassInputSize, { h: number; pad: number; text: string; icon: string }> = {
  sm: { h: 32, pad: 12, text: 'text-[16px] sm:text-[13px]', icon: '[&_svg]:size-3.5' },
  md: { h: 40, pad: 16, text: 'text-[16px] sm:text-sm', icon: '[&_svg]:size-4' },
  lg: { h: 48, pad: 18, text: 'text-[16px]', icon: '[&_svg]:size-[18px]' },
}

const APART = 1.25

const fallback: Record<GlassMaterial, string> = {
  clear:
    'border border-black/10 bg-white/75 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-neutral-900/70 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900',
  tinted: '',
}

const ease = 'ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none'

export const INPUT_SHAKE = { x: [0, -2, 2, -2, 2, 0], ms: 200, ease: 'cubic-bezier(.42,0,1,1)' }

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function now(animation: Animation) {
  const time = document.timeline.currentTime
  if (time !== null) animation.startTime = time
  return animation
}

const Cross = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" aria-hidden>
    <path d="M7 7l10 10M17 7 7 17" />
  </svg>
)

export function GlassInput({
  size = 'md',
  start,
  end,
  clearable = true,
  clearLabel = 'Clear',
  shake = true,
  material = 'clear',
  tint = 0.6,
  blur = 0,
  optics,
  className = '',
  inputClassName = '',
  value,
  defaultValue,
  onValueChange,
  disabled,
  readOnly,
  ...rest
}: GlassInputProps) {
  const s = sizes[size]
  const inputRef = useRef<HTMLInputElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const [typed, setTyped] = useState(() => (defaultValue ?? '') !== '')
  const filled = value !== undefined ? value !== '' : typed
  const out = clearable && filled && !disabled && !readOnly

  const clear = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    if (inputRef.current) {
      if (value === undefined) {
        inputRef.current.value = ''
      }
      inputRef.current.focus()
    }
    setTyped(false)
    onValueChange?.('')
  }

  useEffect(() => {
    const glass = host.current
    const input = inputRef.current
    const el = glass?.closest<HTMLElement>('[data-slot="field"]') ?? glass
    if (!el || !input || !shake) return
    let running: Animation | undefined
    const play = () => {
      if (reduced()) return
      if (running?.playState === 'running' && Number(running.currentTime ?? 0) < 60) return
      running?.cancel()
      running = now(
        el.animate(
          INPUT_SHAKE.x.map((x) => ({ transform: `translateX(${x}px)`, easing: INPUT_SHAKE.ease })),
          { duration: INPUT_SHAKE.ms },
        ),
      )
    }
    let was = input.getAttribute('aria-invalid') === 'true'
    const watch = new MutationObserver(() => {
      const curr = input.getAttribute('aria-invalid') === 'true'
      if (curr && !was) play()
      was = curr
    })
    watch.observe(input, { attributes: true, attributeFilter: ['aria-invalid'] })
    input.addEventListener('invalid', play)
    return () => {
      watch.disconnect()
      input.removeEventListener('invalid', play)
      running?.cancel()
    }
  }, [shake])

  const width = /(^|\s)!?(w-|max-w-full)/.test(className) ? '' : 'w-72 max-w-full'

  return (
    <div
      ref={host}
      data-glass-host=""
      onClick={() => inputRef.current?.focus()}
      style={{ height: s.h, paddingLeft: s.pad, paddingRight: s.pad }}
      className={`group/glass relative inline-flex shrink-0 cursor-text items-center gap-2 rounded-full has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-40 ${s.text} ${s.icon} ${width} ${fallback[material]} ${className}`}
    >
      <GlassLayer
        material={material}
        tint={tint}
        blur={blur}
        swell={false}
        droplet={clearable ? (out ? 'apart' : 'merged') : 'none'}
        optics={optics}
      />
      {start && <span className="flex shrink-0 items-center whitespace-nowrap opacity-60 select-none">{start}</span>}
      <input
        ref={inputRef}
        value={value}
        defaultValue={defaultValue}
        disabled={disabled}
        readOnly={readOnly}
        onChange={(e) => {
          const next = e.target.value
          setTyped(next !== '')
          onValueChange?.(next)
        }}
        className={`h-full min-w-0 flex-1 bg-transparent font-medium outline-none placeholder:font-normal placeholder:text-current/50 disabled:cursor-not-allowed ${inputClassName}`}
        {...rest}
      />
      {end && <span className="flex shrink-0 items-center whitespace-nowrap opacity-60 select-none">{end}</span>}
      {clearable && (
        <>
          <span
            aria-hidden
            className={`-ml-2 shrink-0 transition-[width] duration-300 ${ease}`}
            style={{ width: out ? s.h * APART - s.pad / 2 : 0 }}
          />
          <button
            type="button"
            data-glass-drop=""
            aria-label={clearLabel}
            aria-hidden={!out || undefined}
            tabIndex={out ? 0 : -1}
            onClick={clear}
            style={{ width: s.h, height: s.h }}
            className={`absolute top-1/2 -translate-y-1/2 ${material === 'clear' ? '-right-px' : 'right-0'} grid cursor-pointer place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] ${out ? '' : 'pointer-events-none'}`}
          >
            <span
              aria-hidden
              className={`grid place-items-center transition-[opacity,scale,filter] ${ease} ${out ? 'scale-100 opacity-70 blur-none delay-150 duration-300' : 'scale-[.4] opacity-0 blur-[6px] duration-150 motion-reduce:scale-100 motion-reduce:blur-none'}`}
            >
              <Cross />
            </span>
          </button>
        </>
      )}
    </div>
  )
}

export function GlassInputMessage({ message }: { message: string | null }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (!message || !ref.current || reduced()) return
    ref.current.animate(
      [
        { opacity: 0, transform: 'translateY(10px) scale(0.92)', filter: 'blur(4px)' },
        { opacity: 1, transform: 'translateY(0) scale(1)', filter: 'blur(0px)' },
      ],
      { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' },
    )
  }, [message])
  if (!message) return null
  return (
    <span
      ref={ref}
      className="mt-1.5 inline-block rounded-full bg-[#CE2C3C1F] px-3 py-1 text-xs font-medium text-[#A12D39] backdrop-blur-sm"
    >
      {message}
    </span>
  )
}

export default GlassInput
