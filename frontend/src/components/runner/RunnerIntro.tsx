import { useEffect, useRef, useState } from 'react'
import { DEFAULT_TITLE, usePageMeta } from '../../lib/seo'
import EndCard from './EndCard'
import { viewScale } from './layout'
import { drawLayers, drawStatic, layersFor } from './render'
import { cityAt, yearAt, type City } from './script'
import { createState, FIGURE_X, GRID_H, GRID_W, step } from './sim'
import './runner.css'

const CITIES: Record<City, readonly [string, string]> = {
  nanjing: ['NANJING', '南京'], paris: ['PARIS', '巴黎'], shanghai: ['SHANGHAI', '上海'],
}

export default function RunnerIntro() {
  usePageMeta({ title: DEFAULT_TITLE, path: '/files/soul' })
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const hudRef = useRef<HTMLSpanElement>(null)
  const skipRef = useRef<HTMLAnchorElement>(null)
  const pageRef = useRef<HTMLElement>(null)
  const state = useRef(createState())
  const pendingJump = useRef(false)
  const language = useRef(0)
  const view = useRef({ portrait: false, scale: 1 })
  const [lang, setLang] = useState(0)
  const [started, setStarted] = useState(false)
  const [ended, setEnded] = useState(false)
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  // Touch-only devices have no Space bar to press.
  const [touch] = useState(() => window.matchMedia('(hover: none) and (pointer: coarse)').matches)

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => setReduced(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const resize = () => {
      const w = window.innerWidth, h = window.innerHeight
      const { portrait, scale } = viewScale(w, h, window.devicePixelRatio || 1, reduced)
      canvas.style.width = `${GRID_W * scale}px`
      canvas.style.height = `${GRID_H * scale}px`
      view.current = { portrait, scale }
      // Portrait crops to the figure and the narrow layout's landmarks (render.ts).
      canvas.style.left = portrait ? `${Math.min(0, w * 0.12 - FIGURE_X * scale)}px` : `${(w - GRID_W * scale) / 2}px`
      canvas.parentElement?.style.setProperty('--px', `${scale}px`)
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [reduced, ended])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || ended) return
    const ctx = canvas.getContext('2d')
    if (reduced) {
      if (ctx) drawStatic(ctx)
      return
    }
    if (ctx) drawLayers(ctx, layersFor(state.current, view.current.portrait))
    // Nothing moves before the first input: draw once and wait.
    if (!started) return
    let raf = 0
    let last: number | undefined
    const frame = (now: number) => {
      const elapsed = last === undefined ? 0 : (now - last) / 1000
      last = now
      step(state.current, elapsed, { jump: pendingJump.current })
      pendingJump.current = false
      if (ctx) drawLayers(ctx, layersFor(state.current, view.current.portrait))
      const label = `${yearAt(state.current.t)} · ${CITIES[cityAt(state.current.t)][language.current]}`
      if (hudRef.current && hudRef.current.textContent !== label) hudRef.current.textContent = label
      if (state.current.done) { setEnded(true); return }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [ended, reduced, started])

  useEffect(() => {
    if (ended || reduced) return
    const jump = () => { pendingJump.current = true; setStarted(true) }
    const keydown = (event: KeyboardEvent) => {
      const space = event.code === 'Space' || event.key === ' '
      if (!space && event.key !== 'ArrowUp') return
      // Leave shortcuts alone (Ctrl+Space switches input source on macOS).
      if (event.ctrlKey || event.altKey || event.metaKey) return
      const control = event.target instanceof Element ? event.target.closest('a, button, input, textarea, select, [contenteditable="true"]') : null
      if (control) {
        if (space && control === skipRef.current && !event.repeat) { event.preventDefault(); setEnded(true) }
        return
      }
      if (space) event.preventDefault()
      if (!event.repeat) jump()
    }
    // Any primary-button tap on the page runs (on a phone the stage is only part
    // of the screen), except on the controls.
    const page = pageRef.current
    const pointerdown = (event: PointerEvent) => {
      if (event.button !== 0) return
      if (event.target instanceof Element && event.target.closest('a, button')) return
      jump()
    }
    window.addEventListener('keydown', keydown)
    page?.addEventListener('pointerdown', pointerdown)
    return () => {
      window.removeEventListener('keydown', keydown)
      page?.removeEventListener('pointerdown', pointerdown)
    }
  }, [ended, reduced])

  const toggle = () => {
    const next = 1 - lang
    language.current = next
    setLang(next)
    if (hudRef.current) hudRef.current.textContent = `${yearAt(state.current.t)} · ${CITIES[cityAt(state.current.t)][next]}`
  }
  return <main ref={pageRef} className={`runner-page${reduced ? ' runner-reduced' : ''}`}>
    <nav className="runner-controls" aria-label="Intro controls">
      <button type="button" aria-label="EN / 中" onClick={event => {
        toggle()
        // A mouse click leaves focus on the button, where Space would toggle again
        // instead of running; keyboard activation (detail 0) keeps focus.
        if (event.detail > 0) event.currentTarget.blur()
      }}>{lang ? '中 / EN' : 'EN / 中'}</button>
      <a ref={skipRef} href="/files/soul" onClick={event => {
        // While the run is live, skip shows the end card; after that it is a plain link.
        if (!ended && !reduced) { event.preventDefault(); setEnded(true) }
      }}
        onKeyDown={event => {
          if ((ended || reduced) && event.key === ' ') { event.preventDefault(); event.currentTarget.click() }
        }}>{lang ? '跳过 →' : 'skip →'}</a>
    </nav>
    {(!ended || reduced) && <div className="runner-stage">
      <canvas ref={canvasRef} width={GRID_W} height={GRID_H} role="img"
        aria-label="A pixel runner: Yongkang grows up in Nanjing, moves to Paris, then Shanghai." />
      {!ended && !reduced && <>
        <span className="runner-hud" ref={hudRef}>{'1999 · NANJING'}</span>
        {!started && <p className="runner-hint">{touch ? (lang ? '点击 开始' : 'tap to run') : lang ? '按空格 / 点击 开始' : 'press space / tap to run'}</p>}
      </>}
    </div>}
    {(ended || reduced) && <EndCard />}
  </main>
}
