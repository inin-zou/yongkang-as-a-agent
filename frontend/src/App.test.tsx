import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'

vi.mock('./lib/AuthContext', () => ({ AuthProvider: ({ children }: { children: ReactNode }) => children }))
vi.mock('./lib/auth', () => ({ useAuth: () => ({ user: null, loading: false }) }))
vi.mock('./lib/MusicPlayerContext', () => ({ MusicPlayerProvider: ({ children }: { children: ReactNode }) => children }))
vi.mock('./components/runner/RunnerIntro', () => ({ default: () => <h1>Pixel runner</h1> }))

afterEach(cleanup)
it('routes the entry to the pixel runner', async () => {
  window.history.replaceState(null, '', '/')
  const { default: App } = await import('./App')
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Pixel runner' })).toBeInTheDocument()
})

it('shows a not-found page for unknown paths, including the retired /lab/intro', async () => {
  const { default: App } = await import('./App')
  render(<App />)
  // The router is created once at import: navigate it the way the browser would.
  await act(async () => {
    window.history.pushState(null, '', '/lab/intro')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  expect(await screen.findByRole('heading', { name: 'Not found' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /SOUL\.md/ })).toHaveAttribute('href', '/files/soul')
})
