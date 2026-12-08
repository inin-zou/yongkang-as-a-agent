import { useLocation } from 'react-router-dom'
import { pageTitle, usePageMeta } from '../lib/seo'

// Unknown paths (including the retired /lab/intro). The server already answers
// 404 with noindex; this keeps the in-app view quiet instead of a router error.
export default function NotFoundPage() {
  const { pathname } = useLocation()
  usePageMeta({ title: pageTitle('Not found'), path: pathname, noindex: true })
  return <main style={{ minHeight: '100svh', display: 'grid', placeItems: 'center', background: '#FAF9F6', color: '#171717', padding: 24 }}>
    <div style={{ textAlign: 'center' }}>
      <h1 style={{ margin: 0, fontSize: 32, fontWeight: 500, letterSpacing: '-0.03em' }}>Not found</h1>
      <p style={{ margin: '12px 0 20px', color: '#68675f', fontFamily: 'var(--font-mono, monospace)', fontSize: 13 }}>~{pathname}</p>
      <a href="/files/soul" style={{ color: '#244CB3', textUnderlineOffset: 4 }}>open SOUL.md →</a>
    </div>
  </main>
}
