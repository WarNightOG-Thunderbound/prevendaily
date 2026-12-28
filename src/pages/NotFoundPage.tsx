import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="py-16 text-center">
      <p className="text-4xl font-semibold text-ink-300">404</p>
      <p className="mt-2 text-sm text-ink-400">This page does not exist.</p>
      <Link to="/" className="mt-4 inline-block text-sm text-accent-400 hover:underline">
        Back to overview
      </Link>
    </div>
  )
}
