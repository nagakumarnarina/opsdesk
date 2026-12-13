import { useEffect } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import { formatINR } from '../utils/formatters'
import { calculateMonthlyPayroll } from '../utils/payrollMath'

export default function ConfirmDaysModal({
  isOpen,
  employee,
  workingDays,
  totalMonthDays,
  monthLabel,
  isSaving,
  error,
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    if (!isOpen) {
      return undefined
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !isSaving) {
        onCancel()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [isOpen, isSaving, onCancel])

  if (!isOpen || !employee) {
    return null
  }

  const payroll = calculateMonthlyPayroll(employee, workingDays, totalMonthDays)

  function requestCancel() {
    if (!isSaving) {
      onCancel()
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-[1px]"
        onClick={requestCancel}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-days-title"
        className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 id="confirm-days-title" className="text-lg font-semibold text-slate-900">
            Confirm Working Days
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Review the entered days before saving this payroll row.
          </p>
        </div>

        <div className="space-y-4 px-6 py-5">
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-sm font-semibold text-slate-900">{employee.full_name}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {employee.employee_code} · {employee.company}
            </p>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-200 pt-2">
              <span className="text-xs font-medium text-slate-500">Selected Month</span>
              <span className="text-sm font-semibold text-slate-900">{monthLabel}</span>
            </div>
          </div>

          <div className="rounded-xl border-2 border-blue-200 bg-blue-50 px-4 py-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              Entered Working Days
            </p>
            <p className="mt-2 text-4xl font-bold tabular-nums text-blue-900">
              {workingDays} / {totalMonthDays}
            </p>
            <p className="mt-1 text-sm font-bold uppercase tracking-widest text-blue-700">
              Working Days
            </p>
          </div>

          <div className="space-y-2 rounded-lg border border-slate-200 p-4 text-sm">
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">Prorated Gross</span>
              <span className="font-semibold tabular-nums text-slate-900">
                {formatINR(payroll.proratedGross)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">Total Deductions</span>
              <span className="font-semibold tabular-nums text-red-600">
                {formatINR(payroll.totalDeductions)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-2">
              <span className="font-medium text-slate-700">Net Payable</span>
              <span className="text-base font-bold tabular-nums text-emerald-700">
                {formatINR(payroll.netPayable)}
              </span>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            onClick={requestCancel}
            disabled={isSaving}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isSaving ? 'Saving…' : 'Confirm & Save'}
          </button>
        </div>
      </div>
    </div>
  )
}
