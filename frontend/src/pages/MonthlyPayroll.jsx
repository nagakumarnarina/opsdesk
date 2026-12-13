import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Clock,
  FileText,
  Loader2,
  Lock,
  Search,
  Users,
  Wallet,
} from 'lucide-react'
import ConfirmDaysModal from '../components/ConfirmDaysModal'
import PayslipModal from '../components/PayslipModal'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabaseClient'
import { formatINR } from '../utils/formatters'
import {
  calculateMonthlyPayroll,
  getCurrentYearMonth,
  getDaysInMonth,
} from '../utils/payrollMath'

const controlClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20'

const STATUS_STYLES = {
  Pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Saved: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  Locked: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
}

const tableColumns = [
  { label: 'Employee', align: 'text-left' },
  { label: 'Monthly Gross', align: 'text-right' },
  { label: 'Working Days', align: 'text-center' },
  { label: 'Prorated Gross', align: 'text-right' },
  { label: 'Deductions', align: 'text-right' },
  { label: 'Net Payable', align: 'text-right' },
  { label: 'Status', align: 'text-left' },
  { label: 'Action', align: 'text-right' },
]

function formatMonthLabel(value) {
  const [yearPart, monthPart] = String(value ?? '').split('-')
  const year = Number(yearPart)
  const month = Number(monthPart)

  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return value ?? ''
  }

  return new Date(year, month - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  })
}

function KpiCard({ icon: Icon, label, value, tone }) {
  const toneClass = {
    blue: 'bg-blue-50 text-blue-600',
    amber: 'bg-amber-50 text-amber-600',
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

export default function MonthlyPayroll() {
  const { user } = useAuth()
  const [selectedMonth, setSelectedMonth] = useState(getCurrentYearMonth)
  const [employees, setEmployees] = useState([])
  const [payrollRecords, setPayrollRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [companyFilter, setCompanyFilter] = useState('ALL')
  const [workingDaysDrafts, setWorkingDaysDrafts] = useState({})
  const [confirmModal, setConfirmModal] = useState(null)
  const [modalError, setModalError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isLocking, setIsLocking] = useState(false)
  const [payslipModal, setPayslipModal] = useState(null)
  const errorRef = useRef(null)

  const totalMonthDays = getDaysInMonth(selectedMonth)
  const monthLabel = formatMonthLabel(selectedMonth)

  const fetchPayrollData = useCallback(async () => {
    if (!supabase) {
      setError('Supabase is not configured. Please add your .env credentials.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    const [employeesResult, payrollResult] = await Promise.all([
      supabase
        .from('employees')
        .select('*')
        .eq('is_active', true)
        .order('full_name', { ascending: true }),
      supabase
        .from('payroll_records')
        .select('*')
        .eq('payroll_month', selectedMonth),
    ])

    if (employeesResult.error || payrollResult.error) {
      const message =
        employeesResult.error?.message ||
        payrollResult.error?.message ||
        'Unable to load monthly payroll. Please try again.'

      setError(message)
      setEmployees([])
      setPayrollRecords([])
    } else {
      setEmployees(employeesResult.data ?? [])
      setPayrollRecords(payrollResult.data ?? [])
    }

    setLoading(false)
  }, [selectedMonth])

  useEffect(() => {
    fetchPayrollData()
  }, [fetchPayrollData])

  useEffect(() => {
    setWorkingDaysDrafts({})
    setConfirmModal(null)
    setModalError('')
    setPayslipModal(null)
  }, [selectedMonth])

  useEffect(() => {
    if (error && errorRef.current) {
      errorRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [error])

  const companyOptions = useMemo(() => {
    const unique = new Set(employees.map((employee) => employee.company).filter(Boolean))
    return Array.from(unique).sort((a, b) => a.localeCompare(b))
  }, [employees])

  const recordsByEmployeeId = useMemo(() => {
    const map = new Map()

    payrollRecords.forEach((record) => {
      if (record.payroll_month === selectedMonth) {
        map.set(record.employee_id, record)
      }
    })

    return map
  }, [payrollRecords, selectedMonth])

  const rows = useMemo(
    () =>
      employees.map((employee) => ({
        employee,
        record: recordsByEmployeeId.get(employee.id) ?? null,
      })),
    [employees, recordsByEmployeeId],
  )


  const displayRows = useMemo(() => {
    return rows.map(({ employee, record }) => {
      const draftValue = workingDaysDrafts[employee.id]
      const savedWorkingDays = record ? String(record.working_days) : ''
      const inputValue = draftValue !== undefined ? draftValue : savedWorkingDays
      const numericWorkingDays = inputValue === '' ? null : Number(inputValue)
      const hasValidWorkingDays =
        numericWorkingDays !== null &&
        Number.isFinite(numericWorkingDays) &&
        numericWorkingDays >= 0 &&
        numericWorkingDays <= totalMonthDays

      const calculated = calculateMonthlyPayroll(
        employee,
        hasValidWorkingDays ? numericWorkingDays : 0,
        totalMonthDays,
      )

      const savedWorkingDaysNumber = record ? Number(record.working_days) : null
      const isLocked = record?.status === 'Locked'
      const useSavedSnapshot =
        Boolean(record) &&
        (isLocked || inputValue === '' || numericWorkingDays === savedWorkingDaysNumber)
      const hasAnyValue = Boolean(record) || inputValue !== ''

      const proratedGross = useSavedSnapshot
        ? Number(record.prorated_gross)
        : hasAnyValue
          ? calculated.proratedGross
          : null
      const totalDeductions = useSavedSnapshot
        ? Number(record.total_deductions)
        : hasAnyValue
          ? calculated.totalDeductions
          : null
      const netPayable = useSavedSnapshot
        ? Number(record.net_payable)
        : hasAnyValue
          ? calculated.netPayable
          : null
      const status =
        record?.status === 'Draft' ? 'Pending' : record?.status ?? 'Pending'

      return {
        employee,
        record,
        inputValue,
        numericWorkingDays,
        hasValidWorkingDays,
        calculated,
        proratedGross,
        totalDeductions,
        netPayable,
        status,
        isLocked,
      }
    })
  }, [rows, workingDaysDrafts, totalMonthDays])

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase()

    return displayRows.filter((row) => {
      if (companyFilter !== 'ALL' && row.employee.company !== companyFilter) {
        return false
      }

      if (!term) {
        return true
      }

      return [row.employee.full_name, row.employee.employee_code].some((value) =>
        String(value ?? '').toLowerCase().includes(term),
      )
    })
  }, [displayRows, companyFilter, search])

  const activeEmployeesCount = employees.length
  const pendingCount = displayRows.filter(
    (row) =>
      !row.record ||
      (row.record.status !== 'Saved' && row.record.status !== 'Locked'),
  ).length
  const savedLockedCount = displayRows.filter(
    (row) =>
      row.record &&
      (row.record.status === 'Saved' || row.record.status === 'Locked'),
  ).length
  const savedRecordsForMonthCount = payrollRecords.filter(
    (record) => record.status === 'Saved',
  ).length

  const totalNetPayout = filteredRows.reduce((sum, row) => {
    if (
      row.record &&
      (row.record.status === 'Saved' || row.record.status === 'Locked')
    ) {
      return sum + Number(row.record.net_payable || 0)
    }

    return sum
  }, 0)

  const totals = filteredRows.reduce(
    (accumulator, row) => {
      accumulator.monthlyGross += Number(row.employee.monthly_gross) || 0
      accumulator.proratedGross += Number(row.proratedGross) || 0
      accumulator.deductions += Number(row.totalDeductions) || 0
      accumulator.netPayable += Number(row.netPayable) || 0
      return accumulator
    },
    { monthlyGross: 0, proratedGross: 0, deductions: 0, netPayable: 0 },
  )


  function handleWorkingDaysChange(employeeId, value) {
    setWorkingDaysDrafts((current) => ({ ...current, [employeeId]: value }))
    setError('')
  }

  function openConfirmModal(row) {
    if (!row.hasValidWorkingDays) {
      setError(
        `Enter working days between 0 and ${totalMonthDays} for ${row.employee.full_name}.`,
      )
      return
    }

    const workingDays = Math.round(Number(row.inputValue) * 10) / 10

    setError('')
    setModalError('')
    setConfirmModal({
      employee: row.employee,
      workingDays,
    })
  }

  function closeConfirmModal() {
    if (isSaving) {
      return
    }

    setConfirmModal(null)
    setModalError('')
  }

  async function handleConfirmSave() {
    if (!confirmModal || isSaving) {
      return
    }

    if (!supabase) {
      setModalError('Supabase is not configured. Please add your .env credentials.')
      return
    }

    setIsSaving(true)
    setModalError('')

    const { employee, workingDays } = confirmModal
    const calculated = calculateMonthlyPayroll(employee, workingDays, totalMonthDays)

    const payload = {
      employee_id: employee.id,
      payroll_month: selectedMonth,
      total_month_days: totalMonthDays,
      working_days: workingDays,
      prorated_gross: calculated.proratedGross,
      total_deductions: calculated.totalDeductions,
      net_payable: calculated.netPayable,
      deduction_breakdown: calculated.deductionBreakdown,
      status: 'Saved',
      updated_by: user?.id ?? null,
    }

    const { data: savedRecord, error: saveError } = await supabase
      .from('payroll_records')
      .upsert(payload, { onConflict: 'employee_id,payroll_month' })
      .select()
      .single()

    setIsSaving(false)

    if (saveError) {
      if (
        saveError.code === '42501' ||
        saveError.message?.includes('row-level security')
      ) {
        setModalError('You do not have permission to save payroll for this employee.')
      } else {
        setModalError(saveError.message || 'Unable to save payroll. Please try again.')
      }
      return
    }

    if (!savedRecord) {
      setModalError('Payroll was saved but the row could not be refreshed. Please reload the page.')
      return
    }

    setPayrollRecords((current) => [
      ...current.filter(
        (record) =>
          !(record.employee_id === employee.id && record.payroll_month === selectedMonth),
      ),
      savedRecord,
    ])
    setWorkingDaysDrafts((current) => {
      const next = { ...current }
      delete next[employee.id]
      return next
    })
    setConfirmModal(null)
    setError('')
  }

  async function handleLockMonth() {
    if (isLocking) {
      return
    }

    if (!supabase) {
      setError('Supabase is not configured. Please add your .env credentials.')
      return
    }

    if (savedRecordsForMonthCount === 0) {
      setError('No saved payroll records to lock for this month.')
      return
    }

    const confirmed = window.confirm(
      `Lock all ${savedRecordsForMonthCount} saved payroll record(s) for ${monthLabel}?`,
    )

    if (!confirmed) {
      return
    }

    setIsLocking(true)
    setError('')

    const { error: lockError } = await supabase
      .from('payroll_records')
      .update({ status: 'Locked', updated_by: user?.id ?? null })
      .eq('payroll_month', selectedMonth)
      .eq('status', 'Saved')

    setIsLocking(false)

    if (lockError) {
      if (
        lockError.code === '42501' ||
        lockError.message?.includes('row-level security')
      ) {
        setError('You do not have permission to lock payroll records for this month.')
      } else {
        setError(lockError.message || 'Unable to lock payroll records.')
      }
      return
    }

    setPayrollRecords((current) =>
      current.map((record) =>
        record.payroll_month === selectedMonth && record.status === 'Saved'
          ? { ...record, status: 'Locked', updated_by: user?.id ?? null }
          : record,
      ),
    )
    setWorkingDaysDrafts({})
    setConfirmModal(null)
    setModalError('')
  }


  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Monthly Payroll</h1>
          <p className="mt-1 text-sm text-slate-500">
            Enter working days and review net pay for {monthLabel} · {totalMonthDays} days.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <input
            type="month"
            value={selectedMonth}
            onChange={(event) => {
              const value = event.target.value
              if (value) {
                setSelectedMonth(value)
                setError('')
              }
            }}
            aria-label="Payroll month"
            className={controlClass}
          />

          <select
            value={companyFilter}
            onChange={(event) => {
              setCompanyFilter(event.target.value)
              setError('')
            }}
            aria-label="Filter by company"
            className={controlClass}
          >
            <option value="ALL">All Companies</option>
            {companyOptions.map((company) => (
              <option key={company} value={company}>
                {company}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setError('')
              }}
              placeholder="Search name or ID"
              aria-label="Search employees"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 sm:w-64"
            />
          </div>

          <button
            type="button"
            onClick={handleLockMonth}
            disabled={isLocking || loading || savedRecordsForMonthCount === 0}
            title={
              savedRecordsForMonthCount === 0
                ? 'No saved payroll records to lock for this month'
                : undefined
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLocking ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Lock className="h-4 w-4" />
            )}
            {isLocking ? 'Locking…' : 'Lock Month'}
          </button>
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={Users}
          label="Active Employees"
          value={loading ? '—' : String(activeEmployeesCount)}
          tone="blue"
        />
        <KpiCard
          icon={Clock}
          label="Pending Entry"
          value={loading ? '—' : String(pendingCount)}
          tone="amber"
        />
        <KpiCard
          icon={Lock}
          label="Saved / Locked"
          value={loading ? '—' : String(savedLockedCount)}
          tone="emerald"
        />
        <KpiCard
          icon={Wallet}
          label="Total Net Payout"
          value={loading ? '—' : formatINR(totalNetPayout)}
          tone="indigo"
        />
      </div>

      {error && (
        <div
          ref={errorRef}
          role="alert"
          className="mb-6 flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchPayrollData}
            className="shrink-0 rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="max-h-[70vh] overflow-auto">
          <table className="w-full min-w-[1100px] divide-y divide-slate-200">
            <thead className="sticky top-0 z-20 bg-slate-50">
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
                      <p className="text-sm font-medium text-slate-500">
                        Loading monthly payroll…
                      </p>
                    </div>
                  </td>
                </tr>
              ) : error && employees.length === 0 ? (
                <tr>
                  <td colSpan={tableColumns.length}>
                    <div className="py-16 text-center">
                      <p className="text-sm font-medium text-slate-500">
                        Unable to load monthly payroll. Use Retry above.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={tableColumns.length}>
                    <div className="mx-auto max-w-md px-4 py-16 text-center">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50">
                        <Users className="h-6 w-6 text-blue-600" />
                      </div>
                      <h2 className="mt-4 text-lg font-semibold text-slate-900">
                        {employees.length === 0
                          ? 'No active employees found'
                          : 'No matching employees'}
                      </h2>
                      <p className="mt-2 text-sm leading-6 text-slate-500">
                        {employees.length === 0
                          ? 'Add or activate employees in Employees & Salary Setup.'
                          : 'Try a different search or company filter.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  return (


                    <tr
                      key={row.employee.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-4 py-3">
                        <p className="text-sm font-semibold text-slate-900">
                          {row.employee.full_name}
                        </p>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="text-xs font-medium text-slate-500">
                            {row.employee.employee_code}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                            {row.employee.company}
                          </span>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums text-slate-700">
                        {formatINR(row.employee.monthly_gross)}
                      </td>

                      <td className="px-4 py-3 text-center">
                        <input
                          type="number"
                          min="0"
                          max={totalMonthDays}
                          step="0.5"
                          inputMode="decimal"
                          value={row.inputValue}
                          onChange={(event) =>
                            handleWorkingDaysChange(row.employee.id, event.target.value)
                          }
                          disabled={row.isLocked}
                          aria-label={`Working days for ${row.employee.full_name}`}
                          className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-right text-sm tabular-nums text-slate-900 shadow-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                        />
                        <p className="mt-1 text-[10px] text-slate-400">of {totalMonthDays}</p>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums text-slate-700">
                        {row.proratedGross === null ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          formatINR(row.proratedGross)
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums text-red-600">
                        {row.totalDeductions === null ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          formatINR(row.totalDeductions)
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-semibold tabular-nums text-emerald-700">
                        {row.netPayable === null ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          formatINR(row.netPayable)
                        )}
                      </td>


                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${STATUS_STYLES[row.status]}`}
                        >
                          {row.status}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {row.record &&
                            (row.record.status === 'Saved' ||
                              row.record.status === 'Locked') && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPayslipModal({
                                    employee: row.employee,
                                    record: row.record,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                Payslip
                              </button>
                            )}

                          {row.isLocked ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                              <Lock className="h-3.5 w-3.5" />
                              Locked
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openConfirmModal(row)}
                              className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
                            >
                              Save
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>

            <tfoot className="sticky bottom-0 z-20 bg-slate-100">
              <tr>
                <td className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                  Totals
                </td>
                <td className="px-4 py-3 text-right text-sm font-bold tabular-nums text-slate-900">
                  {formatINR(totals.monthlyGross)}
                </td>
                <td className="px-4 py-3" />
                <td className="px-4 py-3 text-right text-sm font-bold tabular-nums text-slate-900">
                  {formatINR(totals.proratedGross)}
                </td>
                <td className="px-4 py-3 text-right text-sm font-bold tabular-nums text-red-700">
                  {formatINR(totals.deductions)}
                </td>
                <td className="px-4 py-3 text-right text-sm font-bold tabular-nums text-emerald-700">
                  {formatINR(totals.netPayable)}
                </td>
                <td className="px-4 py-3" />
                <td className="px-4 py-3" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <ConfirmDaysModal
        isOpen={Boolean(confirmModal)}
        employee={confirmModal?.employee}
        workingDays={confirmModal?.workingDays}
        totalMonthDays={totalMonthDays}
        monthLabel={monthLabel}
        isSaving={isSaving}
        error={modalError}
        onCancel={closeConfirmModal}
        onConfirm={handleConfirmSave}
      />

      <PayslipModal
        isOpen={Boolean(payslipModal)}
        employee={payslipModal?.employee}
        payrollRecord={payslipModal?.record}
        onClose={() => setPayslipModal(null)}
      />
    </div>
  )
}

