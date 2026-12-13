import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Briefcase,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  GitBranch,
  LogOut,
  Menu,
  Phone,
  ShieldCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const breadcrumbMap = {
  '/payroll/monthly': { section: 'Payroll & Billing', page: 'Monthly Payroll' },
  '/payroll/employees': { section: 'Payroll & Billing', page: 'Employees & Salary Setup' },
  '/payroll/history': { section: 'Payroll & Billing', page: 'Payslip History' },
  '/admin/users': { section: 'Administration', page: 'User Management' },
}

function AccordionSection({ title, icon: Icon, isOpen, onToggle, children, muted = false }) {
  return (
    <div className="mb-1">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-wider transition-colors ${
          muted ? 'text-slate-500 hover:text-slate-400' : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        <span className="flex items-center gap-2">
          <Icon className="h-4 w-4" />
          {title}
        </span>
        {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </button>
      {isOpen && (
        <div className="mt-1 ml-4 space-y-1 border-l border-slate-700/60 pl-3">
          {children}
        </div>
      )}
    </div>
  )
}

function NavItem({ to, icon: Icon, label }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex items-center gap-3 border-l-2 px-3 py-2 text-sm font-medium transition-colors ${
          isActive
            ? 'border-blue-500 bg-blue-600/20 text-blue-400'
            : 'border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
        }`
      }
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{label}</span>
    </NavLink>
  )
}

function DisabledNavItem({ icon: Icon, label }) {
  return (
    <div
      className="flex cursor-not-allowed items-center gap-3 border-l-2 border-transparent px-3 py-2 text-sm text-slate-500"
      title="Coming soon"
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{label}</span>
    </div>
  )
}

export default function AppLayout() {
  const { profile, user, signOut } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [openSections, setOpenSections] = useState({
    payroll: true,
    admin: true,
    operations: false,
  })

  useEffect(() => {
    setSidebarOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!sidebarOpen) {
      return undefined
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [sidebarOpen])

  function toggleSection(section) {
    setOpenSections((current) => ({ ...current, [section]: !current[section] }))
  }

  async function handleSignOut() {
    await signOut()
    navigate('/login', { replace: true })
  }

  const breadcrumb = breadcrumbMap[location.pathname] ?? {
    section: 'Payroll & Billing',
    page: 'Monthly Payroll',
  }
  const displayName = profile?.full_name || user?.email || 'User'
  const roleLabel = profile?.is_superuser ? 'Superuser' : 'Payroll User'
  const showAdmin = Boolean(profile?.is_superuser)

  return (
    <div className="min-h-screen bg-slate-50">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-60 flex-col bg-slate-900 transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600">
              <Briefcase className="h-4 w-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-white">OpsDesk</p>
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Consultancy Portal
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <AccordionSection
            title="Payroll & Billing"
            icon={Wallet}
            isOpen={openSections.payroll}
            onToggle={() => toggleSection('payroll')}
          >
            <NavItem to="/payroll/monthly" icon={Wallet} label="Monthly Payroll" />
            <NavItem to="/payroll/employees" icon={Users} label="Employees & Salary Setup" />
            <NavItem to="/payroll/history" icon={FileText} label="Payslip History" />
          </AccordionSection>

          {showAdmin && (
            <AccordionSection
              title="Administration"
              icon={ShieldCheck}
              isOpen={openSections.admin}
              onToggle={() => toggleSection('admin')}
            >
              <NavItem to="/admin/users" icon={ShieldCheck} label="User Management" />
            </AccordionSection>
          )}

          <AccordionSection
            title="Operations (Coming Soon)"
            icon={Clock}
            isOpen={openSections.operations}
            onToggle={() => toggleSection('operations')}
            muted
          >
            <DisabledNavItem icon={UserPlus} label="Client Recruiters" />
            <DisabledNavItem icon={GitBranch} label="Recruitment Pipeline" />
            <DisabledNavItem icon={Phone} label="HR Contact Tracker" />
          </AccordionSection>
        </nav>

        <div className="border-t border-white/10 px-5 py-4">
          <p className="text-xs font-medium text-slate-500">v1.0</p>
        </div>
      </aside>


      <div className="flex min-h-screen flex-col lg:pl-60">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden shrink-0 text-slate-400 sm:inline">
                {breadcrumb.section}
              </span>
              <span className="hidden text-slate-300 sm:inline">/</span>
              <span className="truncate font-semibold text-slate-900">{breadcrumb.page}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <p
              className="hidden max-w-[180px] truncate text-sm font-semibold text-slate-900 sm:block"
              title={displayName}
            >
              {displayName}
            </p>
            <span className="hidden rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 ring-1 ring-inset ring-blue-600/20 sm:inline-flex">
              {roleLabel}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              title="Log out"
              aria-label="Log out"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

