import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import RunnerIntro from './RunnerIntro'

const END_COPY = 'ai research engineer, post-training, agents, music'
let reduced = false

beforeEach(() => {
  reduced = false
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduced && query.includes('reduce'), media: query,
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
