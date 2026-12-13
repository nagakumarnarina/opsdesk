import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Loader2,
  Pencil,
  Plus,
  Power,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react'
import UserDrawer from '../components/UserDrawer'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabaseClient'

const MODULE_LABELS = {
  payroll: 'Payroll',
  recruitment: 'Recruitment',
  hr: 'HR',
}

const tableColumns = [
  { label: 'User', align: 'text-left' },
  { label: 'Role', align: 'text-left' },
  { label: 'Modules', align: 'text-left' },
  { label: 'Company Access', align: 'text-left' },
  { label: 'Status', align: 'text-left' },
  { label: 'Actions', align: 'text-right' },
]

function getInitials(name) {
  const initials = String(name || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  return initials || '?'
}

function formatModuleLabel(module) {
  return (
    MODULE_LABELS[module] ??
    `${module.charAt(0).toUpperCase()}${module.slice(1)}`
  )
}

function KpiCard({ icon: Icon, label, value, tone }) {
  const toneClass = {
    blue: 'bg-blue-50 text-blue-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    indigo: 'bg-indigo-50 text-indigo-600',
  }[tone]

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${toneClass}`}>
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-0.5 text-xl font-semibold tabular-nums text-slate-900">{value}</p>
        </div>
      </div>
    </div>
  )
}

export default function UserManagement() {
  const { profile: currentProfile } = useAuth()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [togglingId, setTogglingId] = useState(null)

  const fetchUsers = useCallback(async () => {
    if (!supabase) {
      setError('Supabase is not configured. Please add your .env credentials.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    const { data, error: fetchError } = await supabase
      .from('user_profiles')
      .select('*')
      .order('full_name', { ascending: true })

    if (fetchError) {
      setError(fetchError.message || 'Unable to load users. Please try again.')
      setUsers([])
    } else {
      setUsers(data ?? [])
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    fetchUsers()
  }, [fetchUsers])

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase()

    if (!term) {
      return users
    }

    return users.filter((user) =>
      [user.full_name, user.email].some((value) =>
        String(value ?? '').toLowerCase().includes(term),
      ),
    )
  }, [users, search])

  const totalUsers = users.length
  const activeUsers = users.filter((user) => user.is_active).length
  const superusers = users.filter((user) => user.is_superuser).length

  function openAddDrawer() {
    setEditingUser(null)
    setDrawerOpen(true)
  }

  function openEditDrawer(user) {
    setEditingUser(user)
    setDrawerOpen(true)
  }

  function closeDrawer() {
    setDrawerOpen(false)
    setEditingUser(null)
  }

  async function handleToggleActive(user) {
    if (user.id === currentProfile?.id) {
      setError('You cannot deactivate your own account.')
      return
    }

    if (!supabase) {
      setError('Supabase is not configured. Please add your .env credentials.')
      return
    }

    setTogglingId(user.id)
    setError('')

    const { error: toggleError } = await supabase
      .from('user_profiles')
      .update({ is_active: !user.is_active })
      .eq('id', user.id)

    setTogglingId(null)

    if (toggleError) {
      if (
        toggleError.code === '42501' ||
        toggleError.message?.includes('row-level security')
      ) {
        setError('You do not have permission to update this user.')
      } else {
        setError(toggleError.message || 'Unable to update user status.')
      }
      return
    }

    setUsers((current) =>
      current.map((item) =>
        item.id === user.id ? { ...item, is_active: !item.is_active } : item,
      ),
    )
  }


  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">User Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create portal users and control role, module, and company access.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name or email"
              aria-label="Search users"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 sm:w-72"
            />
          </div>

          <button
            type="button"
            onClick={openAddDrawer}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add User
          </button>
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <KpiCard
          icon={Users}
          label="Total Users"
          value={loading ? '—' : String(totalUsers)}
          tone="blue"
        />
        <KpiCard
          icon={UserCheck}
          label="Active Users"
          value={loading ? '—' : String(activeUsers)}
          tone="emerald"
        />
        <KpiCard
          icon={ShieldCheck}
          label="Superusers"
          value={loading ? '—' : String(superusers)}
          tone="indigo"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchUsers}
            className="shrink-0 rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                {tableColumns.map((column) => (
                  <th
                    key={column.label}
                    scope="col"
                    className={`px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 ${column.align}`}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">


              {loading ? (
                <tr>
                  <td colSpan={tableColumns.length}>
                    <div className="flex flex-col items-center justify-center gap-3 py-16">
                      <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                      <p className="text-sm font-medium text-slate-500">Loading users…</p>
                    </div>
                  </td>
                </tr>
              ) : error && users.length === 0 ? (
                <tr>
                  <td colSpan={tableColumns.length}>
                    <div className="py-16 text-center">
                      <p className="text-sm font-medium text-slate-500">
                        Unable to load users. Use Retry above.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={tableColumns.length}>
                    <div className="mx-auto max-w-md px-4 py-16 text-center">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50">
                        <Users className="h-6 w-6 text-blue-600" />
                      </div>
                      <h2 className="mt-4 text-lg font-semibold text-slate-900">
                        {users.length === 0 ? 'No users added yet' : 'No matching users'}
                      </h2>
                      <p className="mt-2 text-sm leading-6 text-slate-500">
                        {users.length === 0
                          ? 'Create the first portal user and assign module and company access.'
                          : 'Try a different name or email search.'}
                      </p>
                      {users.length === 0 && (
                        <button
                          type="button"
                          onClick={openAddDrawer}
                          className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                        >
                          <Plus className="h-4 w-4" />
                          Add User
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const isToggling = togglingId === user.id
                  const isSelf = user.id === currentProfile?.id
                  const modules = Array.isArray(user.modules) ? user.modules : []
                  const companies = Array.isArray(user.companies) ? user.companies : []
                  const hasAllCompanies = companies.includes('ALL')

                  return (


                    <tr key={user.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-sm font-semibold text-blue-700">
                            {getInitials(user.full_name)}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {user.full_name}
                            </p>
                            <p className="text-xs font-medium text-slate-500">{user.email}</p>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                            user.is_superuser
                              ? 'bg-indigo-50 text-indigo-700 ring-indigo-600/20'
                              : 'bg-slate-100 text-slate-600 ring-slate-500/20'
                          }`}
                        >
                          {user.is_superuser ? 'Superuser' : 'Standard'}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        {modules.length === 0 ? (
                          <span className="text-xs text-slate-400">None</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {modules.map((module) => (
                              <span
                                key={module}
                                className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-600/20"
                              >
                                {formatModuleLabel(module)}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {companies.length === 0 ? (
                          <span className="text-xs text-slate-400">None</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {hasAllCompanies ? (
                              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
                                ALL
                              </span>
                            ) : (
                              companies.map((company) => (
                                <span
                                  key={company}
                                  className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
                                >
                                  {company}
                                </span>
                              ))
                            )}
                          </div>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                            user.is_active
                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                              : 'bg-slate-100 text-slate-600 ring-slate-500/20'
                          }`}
                        >
                          {user.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>


                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditDrawer(user)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(user)}
                            disabled={isSelf || isToggling}
                            title={
                              isSelf
                                ? 'You cannot deactivate your own account.'
                                : undefined
                            }
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                              user.is_active
                                ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {isToggling ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Power className="h-3.5 w-3.5" />
                            )}
                            {isToggling
                              ? 'Updating…'
                              : user.is_active
                                ? 'Deactivate'
                                : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <UserDrawer
        isOpen={drawerOpen}
        profile={editingUser}
        currentUserId={currentProfile?.id}
        onClose={closeDrawer}
        onSaved={fetchUsers}
      />
    </div>
  )
}

