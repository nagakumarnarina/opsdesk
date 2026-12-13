import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Download,
  FileText,
  Loader2,
  Lock,
  Search,
  Wallet,
} from 'lucide-react'
import PayslipModal from '../components/PayslipModal'
import { supabase } from '../lib/supabaseClient'
import { formatINR } from '../utils/formatters'
import {
  downloadPayslipPDF,
  formatPayrollMonth,
} from '../utils/payslipPdf'

const controlClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20'

const STATUS_STYLES = {
  Draft: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Saved: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  Locked: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
}

const tableColumns = [
  { label: 'Month', align: 'text-left' },
  { label: 'Employee', align: 'text-left' },
  { label: 'Company', align: 'text-left' },
  { label: 'Working Days', align: 'text-center' },
  { label: 'Prorated Gross', align: 'text-right' },
  { label: 'Deductions', align: 'text-right' },
  { label: 'Net Payable', align: 'text-right' },
  { label: 'Status', align: 'text-left' },
  { label: 'Action', align: 'text-right' },
]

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

export default function PayslipHistory() {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [monthFilter, setMonthFilter] = useState('ALL')
  const [companyFilter, setCompanyFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [payslipModal, setPayslipModal] = useState(null)

  const fetchPayrollHistory = useCallback(async () => {
    if (!supabase) {
      setError('Supabase is not configured. Please add your .env credentials.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    const { data, error: fetchError } = await supabase
      .from('payroll_records')
      .select('*, employee:employees(*)')
      .order('payroll_month', { ascending: false })

    if (fetchError) {
      setError(fetchError.message || 'Unable to load payslip history. Please try again.')
      setRecords([])
    } else {
      setRecords(data ?? [])
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    fetchPayrollHistory()
  }, [fetchPayrollHistory])

  const monthOptions = useMemo(() => {
    const unique = new Set(
      records.map((record) => record.payroll_month).filter(Boolean),
    )
    return Array.from(unique).sort((a, b) => b.localeCompare(a))
  }, [records])

  const companyOptions = useMemo(() => {
    const unique = new Set(
      records.map((record) => record.employee?.company).filter(Boolean),
    )
    return Array.from(unique).sort((a, b) => a.localeCompare(b))
  }, [records])

  const filteredRecords = useMemo(() => {
    const term = search.trim().toLowerCase()

    return records.filter((record) => {
      if (!record.employee) {
        return false
      }

      if (monthFilter !== 'ALL' && record.payroll_month !== monthFilter) {
        return false
      }

      if (companyFilter !== 'ALL' && record.employee.company !== companyFilter) {
        return false
      }

      if (statusFilter !== 'ALL' && record.status !== statusFilter) {
        return false
      }

      if (!term) {
        return true
      }

      return [record.employee.full_name, record.employee.employee_code].some((value) =>
        String(value ?? '').toLowerCase().includes(term),
      )
    })
  }, [records, monthFilter, companyFilter, statusFilter, search])

  const totalPayslips = filteredRecords.length
  const lockedPayslips = filteredRecords.filter(
    (record) => record.status === 'Locked',
  ).length
  const totalNetDisbursed = filteredRecords.reduce(
    (sum, record) => sum + Number(record.net_payable || 0),
    0,
  )


  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Payslip History
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Browse saved payroll periods and download historical payslips.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <select
            value={monthFilter}
            onChange={(event) => setMonthFilter(event.target.value)}
            aria-label="Filter by month"
            className={controlClass}
          >
            <option value="ALL">All Months</option>
            {monthOptions.map((month) => (
              <option key={month} value={month}>
                {formatPayrollMonth(month)}
              </option>
            ))}
          </select>

          <select
            value={companyFilter}
            onChange={(event) => setCompanyFilter(event.target.value)}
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

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
            className={controlClass}
          >
            <option value="ALL">All Statuses</option>
            <option value="Saved">Saved</option>
            <option value="Locked">Locked</option>
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name or ID"
              aria-label="Search employees"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 sm:w-56"
            />
          </div>
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <KpiCard
          icon={FileText}
          label="Total Payslips"
          value={loading ? '—' : String(totalPayslips)}
          tone="blue"
        />
        <KpiCard
          icon={Lock}
          label="Locked Payslips"
          value={loading ? '—' : String(lockedPayslips)}
          tone="emerald"
        />
        <KpiCard
          icon={Wallet}
          label="Total Net Disbursed"
          value={loading ? '—' : formatINR(totalNetDisbursed)}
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
            onClick={fetchPayrollHistory}
            className="shrink-0 rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1150px] divide-y divide-slate-200">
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
                      <p className="text-sm font-medium text-slate-500">
                        Loading payslip history…
                      </p>
                    </div>
                  </td>
                </tr>
              ) : error && records.length === 0 ? (
                <tr>
                  <td colSpan={tableColumns.length}>
                    <div className="py-16 text-center">
                      <p className="text-sm font-medium text-slate-500">
                        Unable to load payslip history. Use Retry above.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={tableColumns.length}>
                    <div className="mx-auto max-w-md px-4 py-16 text-center">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50">
                        <FileText className="h-6 w-6 text-blue-600" />
                      </div>
                      <h2 className="mt-4 text-lg font-semibold text-slate-900">
                        {records.length === 0 ? 'No payslips found' : 'No matching payslips'}
                      </h2>
                      <p className="mt-2 text-sm leading-6 text-slate-500">
                        {records.length === 0
                          ? 'Save payroll from Monthly Payroll to create the first payslip.'
                          : 'Try a different month, company, status, or search.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredRecords.map((record) => {
                  const employee = record.employee

                  return (


                    <tr
                      key={record.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-slate-700">
                        {formatPayrollMonth(record.payroll_month)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <p className="text-sm font-semibold text-slate-900">
                          {employee.full_name}
                        </p>
                        <p className="text-xs font-medium text-slate-500">
                          {employee.employee_code}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                          {employee.company}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-center text-sm tabular-nums text-slate-700">
                        {record.working_days} / {record.total_month_days}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums text-slate-700">
                        {formatINR(record.prorated_gross)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums text-red-600">
                        {formatINR(record.total_deductions)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-semibold tabular-nums text-emerald-700">
                        {formatINR(record.net_payable)}
                      </td>


                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                            STATUS_STYLES[record.status] ?? STATUS_STYLES.Draft
                          }`}
                        >
                          {record.status}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setPayslipModal({ employee, record })
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            View / PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadPayslipPDF(employee, record)}
                            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white p-1.5 text-slate-600 transition hover:bg-slate-100"
                            aria-label={`Download payslip for ${employee.full_name}`}
                            title="Download PDF"
                          >
                            <Download className="h-3.5 w-3.5" />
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

      <PayslipModal
        isOpen={Boolean(payslipModal)}
        employee={payslipModal?.employee}
        payrollRecord={payslipModal?.record}
        onClose={() => setPayslipModal(null)}
      />
    </div>
  )
}

