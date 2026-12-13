import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Loader2,
  Pencil,
  Plus,
  Power,
  Search,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react'
import EmployeeDrawer from '../components/EmployeeDrawer'
import { supabase } from '../lib/supabaseClient'
import { calculateEmployeePreview, formatINR } from '../utils/formatters'

function getInitials(name) {
  const initials = String(name || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  return initials || '?'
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

const tableColumns = [
  { label: 'Employee', align: 'text-left' },
  { label: 'Company & Type', align: 'text-left' },
  { label: 'Monthly Gross', align: 'text-right' },
  { label: 'Total Deductions', align: 'text-right' },
  { label: 'Est. Net Pay', align: 'text-right' },
  { label: 'Status', align: 'text-left' },
  { label: 'Actions', align: 'text-right' },
]

export default function Employees() {
  const [employees, setEmployees] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [companyFilter, setCompanyFilter] = useState('ALL')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState(null)
  const [togglingId, setTogglingId] = useState(null)

  const fetchEmployees = useCallback(async () => {
    if (!supabase) {
      setError('Supabase is not configured. Please add your .env credentials.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    const { data, error: fetchError } = await supabase
      .from('employees')
      .select('*')
      .order('full_name', { ascending: true })

    if (fetchError) {
      setError(fetchError.message || 'Unable to load employees. Please try again.')
      setEmployees([])
    } else {
      setEmployees(data ?? [])
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    fetchEmployees()
  }, [fetchEmployees])

  const companyOptions = useMemo(() => {
    const unique = new Set(employees.map((employee) => employee.company).filter(Boolean))
    return Array.from(unique).sort((a, b) => a.localeCompare(b))
  }, [employees])

  const filteredEmployees = useMemo(() => {
    const term = search.trim().toLowerCase()

    return employees.filter((employee) => {
      if (companyFilter !== 'ALL' && employee.company !== companyFilter) {
        return false
      }

      if (!term) {
        return true
      }

      return [employee.full_name, employee.employee_code, employee.company].some((value) =>
        String(value ?? '').toLowerCase().includes(term),
      )
    })
  }, [employees, search, companyFilter])

  const totalEmployees = employees.length
  const activeEmployees = employees.filter((employee) => employee.is_active).length
  const activeMonthlyGross = employees.reduce(
    (sum, employee) => sum + (employee.is_active ? Number(employee.monthly_gross) || 0 : 0),
    0,
  )

  function openAddDrawer() {
    setEditingEmployee(null)
    setDrawerOpen(true)
  }

  function openEditDrawer(employee) {
    setEditingEmployee(employee)
    setDrawerOpen(true)
  }

  function closeDrawer() {
    setDrawerOpen(false)
    setEditingEmployee(null)
  }

  async function handleToggleActive(employee) {
    if (!supabase) {
      setError('Supabase is not configured. Please add your .env credentials.')
      return
    }

    setTogglingId(employee.id)
    setError('')

    const { error: toggleError } = await supabase
      .from('employees')
      .update({ is_active: !employee.is_active })
      .eq('id', employee.id)

    setTogglingId(null)

    if (toggleError) {
      if (
        toggleError.code === '42501' ||
        toggleError.message?.includes('row-level security')
      ) {
        setError('You do not have permission to update this employee.')
      } else {
        setError(toggleError.message || 'Unable to update employee status.')
      }
      return
    }

    setEmployees((current) =>
      current.map((item) =>
        item.id === employee.id ? { ...item, is_active: !item.is_active } : item,
      ),
    )
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Employees &amp; Salary Setup
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage employee records, earnings, and statutory deductions.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, ID, or company"
              aria-label="Search employees"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 sm:w-72"
            />
          </div>

          <select
            value={companyFilter}
            onChange={(event) => setCompanyFilter(event.target.value)}
            aria-label="Filter by company"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="ALL">All Companies</option>
            {companyOptions.map((company) => (
              <option key={company} value={company}>
                {company}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={openAddDrawer}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add Employee
          </button>
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <KpiCard
          icon={Users}
          label="Total Employees"
          value={loading ? '—' : String(totalEmployees)}
          tone="blue"
        />
        <KpiCard
          icon={UserCheck}
          label="Active Employees"
          value={loading ? '—' : String(activeEmployees)}
          tone="emerald"
        />
        <KpiCard
          icon={Wallet}
          label="Monthly Gross Payroll"
          value={loading ? '—' : formatINR(activeMonthlyGross)}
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
            onClick={fetchEmployees}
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
                      <p className="text-sm font-medium text-slate-500">Loading employees…</p>
                    </div>
                  </td>
                </tr>
              ) : error && employees.length === 0 ? (
                <tr>
                  <td colSpan={tableColumns.length}>
                    <div className="py-16 text-center">
                      <p className="text-sm font-medium text-slate-500">
                        Unable to load employees. Use Retry above.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={tableColumns.length}>
                    <div className="mx-auto max-w-md px-4 py-16 text-center">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50">
                        <Users className="h-6 w-6 text-blue-600" />
                      </div>
                      <h2 className="mt-4 text-lg font-semibold text-slate-900">
                        {employees.length === 0
                          ? 'No employees added yet'
                          : 'No matching employees'}
                      </h2>
                      <p className="mt-2 text-sm leading-6 text-slate-500">
                        {employees.length === 0
                          ? 'Add your first employee to start building the salary setup.'
                          : 'Try a different search term or company filter.'}
                      </p>
                      {employees.length === 0 && (
                        <button
                          type="button"
                          onClick={openAddDrawer}
                          className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                        >
                          <Plus className="h-4 w-4" />
                          Add Employee
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((employee) => {
                  const preview = calculateEmployeePreview(employee)
                  const isToggling = togglingId === employee.id

                  return (


                    <tr key={employee.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-sm font-semibold text-blue-700">
                            {getInitials(employee.full_name)}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {employee.full_name}
                            </p>
                            <p className="text-xs font-medium text-slate-500">
                              {employee.employee_code}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <p className="text-sm text-slate-800">{employee.company}</p>
                        <span
                          className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                            employee.employment_type === 'In-house'
                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                              : 'bg-amber-50 text-amber-700 ring-amber-600/20'
                          }`}
                        >
                          {employee.employment_type}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums text-slate-700">
                        {formatINR(employee.monthly_gross)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums text-red-600">
                        {formatINR(preview.totalDeductions)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-semibold tabular-nums text-emerald-700">
                        {formatINR(preview.estimatedNet)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                            employee.is_active
                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                              : 'bg-slate-100 text-slate-600 ring-slate-500/20'
                          }`}
                        >
                          {employee.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditDrawer(employee)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(employee)}
                            disabled={isToggling}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                              employee.is_active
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
                              : employee.is_active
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

      <EmployeeDrawer
        isOpen={drawerOpen}
        employee={editingEmployee}
        onClose={closeDrawer}
        onSaved={fetchEmployees}
      />
    </div>
  )
}

