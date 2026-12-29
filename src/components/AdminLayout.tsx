import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { FullPageLoader } from '@/components/ui/Spinner'
import { Button } from '@/components/ui/Button'
import { Logo } from '@/components/Logo'
import { cn } from '@/lib/utils'

const links = [
  { to: '/admin/photos', label: 'Photos' },
  { to: '/admin/settings', label: 'Event settings' },
  { to: '/admin/qr', label: 'QR code' },
]

export function AdminLayout() {
  const { email, loading, signOut } = useAuth()
  const location = useLocation()

  if (loading) return <FullPageLoader label="Please wait…" />
  if (!email) return <Navigate to="/admin" replace state={{ from: location.pathname }} />

  return (
    <div className="min-h-screen">
      <header className="border-b-4 border-navy-900 bg-navy-900 text-white">
        <div className="retro-stripe h-2 w-full" aria-hidden="true" />
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Logo size="sm" plate className="hidden px-3 py-2 sm:inline-flex" />
            <div>
              <p className="font-display text-2xl font-extrabold text-gold">Organiser dashboard</p>
              <p className="text-base text-navy-100">{email}</p>
            </div>
          </div>
          <Button size="sm" variant="ghost" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
        <nav aria-label="Dashboard sections" className="mx-auto w-full max-w-6xl px-4 pb-3 sm:px-6">
          <ul className="flex flex-wrap gap-2">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex min-h-[52px] items-center rounded-xl px-5 font-display text-lg font-bold transition-colors',
                      isActive ? 'bg-gold text-navy-900' : 'bg-navy-700 text-white hover:bg-navy-500',
                    )
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}
