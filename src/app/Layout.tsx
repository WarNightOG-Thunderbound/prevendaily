import { NavLink, Outlet } from 'react-router-dom'

const NAV_ITEMS: { to: string; label: string; end: boolean }[] = [
  { to: '/', label: 'Overview', end: true },
  { to: '/simulator', label: 'Response Simulator', end: false },
  { to: '/planner', label: 'AI Planner', end: false },
  { to: '/diseases', label: 'Disease Library', end: false },
  { to: '/prevention', label: 'Prevention Library', end: false },
  { to: '/intelligence', label: 'Intelligence', end: false },
  { to: '/about', label: 'About', end: false },
]

function navClass({ isActive }: { isActive: boolean }) {
  return [
    'rounded-md px-3 py-2 text-sm font-medium transition-colors',
    isActive
      ? 'bg-ink-700 text-ink-100'
      : 'text-ink-300 hover:bg-ink-800 hover:text-ink-100',
  ].join(' ')
}

export function Layout() {
  return (
    <div className="flex min-h-screen flex-col bg-ink-950">
      {/* Top bar — mobile nav + brand */}
      <header className="sticky top-0 z-40 border-b border-ink-700 bg-ink-900/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <NavLink to="/" className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent-600 text-sm font-bold text-ink-950">
              P
            </span>
            <span className="text-base font-semibold tracking-tight text-ink-100">
              Prevendaily
            </span>
            <span className="hidden rounded border border-ink-600 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-ink-400 sm:inline">
              Outbreak intelligence
            </span>
          </NavLink>

          {/* Desktop nav */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Mobile nav */}
        <nav
          className="flex gap-1 overflow-x-auto border-t border-ink-800 px-4 py-2 md:hidden"
          aria-label="Primary mobile"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                [
                  'whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium',
                  isActive ? 'bg-ink-700 text-ink-100' : 'text-ink-300',
                ].join(' ')
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        <Outlet />
      </main>

      <footer className="border-t border-ink-800 py-4">
        <div className="mx-auto max-w-7xl px-4 text-xs text-ink-500">
          Prevendaily is a public-health intelligence and simulation platform. Simulation outputs
          are hypothetical model results, not predictions.{' '}
          <NavLink to="/about" className="text-accent-400 hover:underline">
            Methodology &amp; data provenance
          </NavLink>
        </div>
      </footer>
    </div>
  )
}
