import { Navigate, Outlet, useNavigate } from 'react-router-dom'
import { Loader2, LogOut, ShieldAlert } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function ProtectedRoute({
  children,
  requireSuperuser = false,
  requireModule,
}) {
  const { session, profile, loading, signOut } = useAuth()
  const navigate = useNavigate()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3" role="status" aria-live="polite">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          <span className="sr-only">Loading OpsDesk</span>
        </div>
      </div>
    )
  }

  if (!session) {
    return <Navigate to="/login" replace />
  }

  const isInactive = profile?.is_active === false
  const lacksSuperuser = requireSuperuser && !profile?.is_superuser
  const lacksModule =
    Boolean(requireModule) &&
    !profile?.is_superuser &&
    !profile?.modules?.includes(requireModule)
  const hasNoProfile = !profile

  async function handleSignOut() {
    await signOut()
    navigate('/login', { replace: true })
  }

  if (hasNoProfile || isInactive || lacksSuperuser || lacksModule) {
    let message = 'You do not have permission to access this section.'

    if (hasNoProfile) {
      message = 'Your OpsDesk profile could not be found. Please contact your administrator.'
    } else if (isInactive) {
      message = 'Your account has been deactivated. Please contact your administrator.'
    } else if (lacksSuperuser) {
      message = 'You need superuser access to view this page.'
    } else if (lacksModule) {
      message = `Your account does not have access to the ${requireModule} module.`
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50">
            <ShieldAlert className="h-6 w-6 text-amber-600" />
          </div>
          <h1 className="mt-4 text-xl font-semibold text-slate-900">Access Restricted</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">{message}</p>
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </div>
    )
  }

  return children ?? <Outlet />
}
