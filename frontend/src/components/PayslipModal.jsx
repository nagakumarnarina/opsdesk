import { useEffect } from 'react'
import { Download, X } from 'lucide-react'
import { formatINR } from '../utils/formatters'
import {
  buildPayslipData,
  COMPANY_NAME,
  downloadPayslipPDF,
} from '../utils/payslipPdf'

export default function PayslipModal({ isOpen, employee, payrollRecord, onClose }) {
  useEffect(() => {
    if (!isOpen) {
      return undefined
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [isOpen, onClose])

  if (!isOpen || !employee || !payrollRecord) {
    return null
  }

  const payslip = buildPayslipData(employee, payrollRecord)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="payslip-modal-title"
        className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="payslip-modal-title" className="text-lg font-semibold text-slate-900">
              Payslip Preview
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {employee.full_name} · {payslip.monthLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close payslip preview"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6">
          <div className="mx-auto max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="bg-slate-900 px-6 py-5 text-white">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xl font-bold tracking-tight">{COMPANY_NAME}</p>
                  <p className="mt-0.5 text-xs text-slate-400">Consultancy Portal</p>
                </div>
                <p className="text-sm font-semibold uppercase tracking-wider text-blue-200">
                  Payslip for {payslip.monthLabel}
                </p>
              </div>
            </div>
            <div className="h-1 bg-blue-600" />

            <div className="px-6 py-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Employee &amp; Bank Details
              </h3>

              <div className="mt-3 grid gap-x-6 gap-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                {payslip.employeeDetails.map((item) => (
                  <div key={item.label} className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      {item.label}
                    </p>
                    <p
                      className="mt-0.5 truncate text-sm font-medium text-slate-900"
                      title={item.value}
                    >
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>

              <h3 className="mt-6 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Earnings &amp; Deductions
              </h3>

              <div className="mt-3 grid gap-4 md:grid-cols-2">
                <div className="overflow-hidden rounded-lg border border-slate-200">
                  <div className="flex items-center justify-between bg-blue-600 px-3 py-2 text-xs font-bold uppercase tracking-wider text-white">
                    <span>Earnings</span>
                    <span>Amount</span>
                  </div>
                  <div className="divide-y divide-slate-200">
                    {payslip.earnings.map((item) => (
                      <div
                        key={item.label}
                        className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                      >
                        <span
                          className={
                            item.emphasis
                              ? 'font-semibold text-slate-900'
                              : 'text-slate-600'
                          }
                        >
                          {item.label}
                        </span>
                        <span className="tabular-nums text-slate-900">
                          {formatINR(item.amount)}
                        </span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-3 bg-slate-100 px-3 py-2 text-sm font-bold">
                      <span>Total Earnings</span>
                      <span className="tabular-nums">
                        {formatINR(payslip.totalEarnings)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="overflow-hidden rounded-lg border border-slate-200">
                  <div className="flex items-center justify-between bg-blue-600 px-3 py-2 text-xs font-bold uppercase tracking-wider text-white">
                    <span>Deductions</span>
                    <span>Amount</span>
                  </div>
                  <div className="divide-y divide-slate-200">
                    {payslip.deductions.map((item) => (
                      <div
                        key={item.label}
                        className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                      >
                        <span className="text-slate-600">{item.label}</span>
                        <span className="tabular-nums text-red-600">
                          {formatINR(item.amount)}
                        </span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-3 bg-slate-100 px-3 py-2 text-sm font-bold">
                      <span>Total Deductions</span>
                      <span className="tabular-nums text-red-700">
                        {formatINR(payslip.totalDeductions)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                    Net Payable
                  </p>
                  <p className="mt-0.5 text-xs text-blue-600">
                    Net pay after statutory deductions
                  </p>
                </div>
                <p className="text-2xl font-bold tabular-nums text-blue-900">
                  {formatINR(payslip.netPayable)}
                </p>
              </div>

              <p className="mt-4 text-center text-[10px] text-slate-400">
                This is a computer-generated payslip and does not require a physical
                signature.
              </p>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-100"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => downloadPayslipPDF(employee, payrollRecord)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Download className="h-4 w-4" />
            Download PDF
          </button>
        </div>
      </div>
    </div>
  )
}

