import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import RunnerIntro from './RunnerIntro'

const END_COPY = 'ai research engineer, post-training, agents, music'
let reduced = false
let coarse = false

beforeEach(() => {
  reduced = false
  coarse = false
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: (reduced && query.includes('reduce')) || (coarse && query.includes('coarse')), media: query,
    addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {},
  }))
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 16) as unknown as number)
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const hint = () => screen.queryByText('press space / tap to run')

it('shows the hint and skip', () => {
  render(<RunnerIntro />)
  expect(hint()).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /skip/ })).toBeInTheDocument()
  expect(screen.getByLabelText(/pixel runner/i)).toBeInTheDocument()
})

it('starts on space', () => {
  render(<RunnerIntro />)
  act(() => { fireEvent.keyDown(document.body, { key: ' ', code: 'Space' }) })
  expect(hint()).not.toBeInTheDocument()
})

it('ignores key repeat', () => {
  render(<RunnerIntro />)
  act(() => { fireEvent.keyDown(document.body, { key: ' ', code: 'Space', repeat: true }) })
  expect(hint()).toBeInTheDocument()
})

it('space on focused skip shows end card', () => {
  render(<RunnerIntro />)
  const skip = screen.getByRole('link', { name: /skip/ })
  skip.focus()
  act(() => { fireEvent.keyDown(skip, { key: ' ', code: 'Space' }) })
  expect(screen.getByText(END_COPY)).toBeInTheDocument()
})

it('skip click shows the end card', () => {
  render(<RunnerIntro />)
  act(() => { fireEvent.click(screen.getByRole('link', { name: /skip/ })) })
  expect(screen.getByText('yongkang zou')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'explore my work →' })).toHaveAttribute('href', '/files/soul')
})

it('prevents page scroll', () => {
  render(<RunnerIntro />)
  const event = new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true })
  act(() => { document.body.dispatchEvent(event) })
  expect(event.defaultPrevented).toBe(true)
})

it('reduced motion shows end card', () => {
  reduced = true
  render(<RunnerIntro />)
  expect(screen.getByText(END_COPY)).toBeInTheDocument()
  expect(hint()).not.toBeInTheDocument()
})

it('switches labels between English and Chinese', () => {
  render(<RunnerIntro />)
  expect(screen.getByText(/NANJING/)).toBeInTheDocument()
  act(() => { fireEvent.click(screen.getByRole('button', { name: /EN|中/ })) })
  expect(screen.getByText(/南京/)).toBeInTheDocument()
  expect(screen.getByText('按空格 / 点击 开始')).toBeInTheDocument()
})

it('lets skip navigate once the end card shows (reduced motion)', () => {
  reduced = true
  render(<RunnerIntro />)
  const click = new MouseEvent('click', { bubbles: true, cancelable: true })
  act(() => { screen.getByRole('link', { name: /skip/ }).dispatchEvent(click) })
  expect(click.defaultPrevented).toBe(false)
})

it('lets a second skip navigate after the first showed the card', () => {
  render(<RunnerIntro />)
  act(() => { fireEvent.click(screen.getByRole('link', { name: /skip/ })) })
  const click = new MouseEvent('click', { bubbles: true, cancelable: true })
  act(() => { screen.getByRole('link', { name: /skip/ }).dispatchEvent(click) })
  expect(click.defaultPrevented).toBe(false)
})

it('releases focus from the language toggle after a mouse click, so Space runs', () => {
  render(<RunnerIntro />)
  const toggle = screen.getByRole('button', { name: /EN|中/ })
  toggle.focus()
  act(() => { fireEvent.click(toggle, { detail: 1 }) })
  expect(document.activeElement).not.toBe(toggle)
  act(() => { fireEvent.keyDown(document.body, { key: ' ', code: 'Space' }) })
  expect(screen.queryByText('按空格 / 点击 开始')).not.toBeInTheDocument()
})

it('exposes the canvas as an image with the story as its name', () => {
  render(<RunnerIntro />)
  expect(screen.getByRole('img', { name: /pixel runner/i })).toBeInTheDocument()
})

it('starts on a tap anywhere on the stage, including the hint', () => {
  render(<RunnerIntro />)
  act(() => { fireEvent.pointerDown(hint()!, { button: 0 }) })
  expect(hint()).not.toBeInTheDocument()
})

it('ignores Space with Ctrl, Alt or Cmd held', () => {
  render(<RunnerIntro />)
  for (const mod of ['ctrlKey', 'altKey', 'metaKey']) {
    const event = new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true, [mod]: true })
    act(() => { document.body.dispatchEvent(event) })
    expect(event.defaultPrevented).toBe(false)
  }
  expect(hint()).toBeInTheDocument()
})

it('does not run a frame loop before the first input', async () => {
  const raf = vi.fn((cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 16) as unknown as number)
  vi.stubGlobal('requestAnimationFrame', raf)
  render(<RunnerIntro />)
  await act(async () => { await new Promise(r => setTimeout(r, 100)) })
  expect(raf).not.toHaveBeenCalled()
  act(() => { fireEvent.keyDown(document.body, { key: ' ', code: 'Space' }) })
  await act(async () => { await new Promise(r => setTimeout(r, 50)) })
  expect(raf).toHaveBeenCalled()
})

it('starts on a tap anywhere on the page, but not on the controls', () => {
  render(<RunnerIntro />)
  act(() => { fireEvent.pointerDown(screen.getByRole('button', { name: /EN|中/ }), { button: 0 }) })
  expect(hint()).toBeInTheDocument()
  act(() => { fireEvent.pointerDown(screen.getByRole('main'), { button: 0 }) })
  expect(hint()).not.toBeInTheDocument()
})

it('asks touch-only devices to tap, not press Space', () => {
  coarse = true
  render(<RunnerIntro />)
  expect(screen.getByText('tap to run')).toBeInTheDocument()
  expect(hint()).not.toBeInTheDocument()
})
