import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Calculator, Loader2, X } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { calculateEmployeePreview, formatINR } from '../utils/formatters'

const inputClass =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400'

const labelClass = 'block text-sm font-medium text-slate-700'

const emptyForm = {
  employee_code: '',
  full_name: '',
  email: '',
  company: '',
  employment_type: 'Contract',
  designation: '',
  is_active: true,
  monthly_gross: '',
  basic_salary: '',
  hra: '',
  other_allowances: '',
  pf_enabled: false,
  pf_amount: '',
  esi_enabled: false,
  esi_amount: '',
  insurance_enabled: false,
  insurance_amount: '',
  pt_amount: '',
  tds_amount: '',
  other_deductions: '',
  bank_name: '',
  bank_account_no: '',
  ifsc_code: '',
  pan_number: '',
}

function toInputValue(value) {
  if (value === null || value === undefined) {
    return ''
  }
  return String(value)
}

function toNumber(value) {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : 0
}

function employeeToForm(employee) {
  if (!employee) {
    return { ...emptyForm }
  }

  return {
    employee_code: employee.employee_code ?? '',
    full_name: employee.full_name ?? '',
    email: employee.email ?? '',
    company: employee.company ?? '',
    employment_type: employee.employment_type === 'In-house' ? 'In-house' : 'Contract',
    designation: employee.designation ?? '',
    is_active: employee.is_active ?? true,
    monthly_gross: toInputValue(employee.monthly_gross),
    basic_salary: toInputValue(employee.basic_salary),
    hra: toInputValue(employee.hra),
    other_allowances: toInputValue(employee.other_allowances),
    pf_enabled: Boolean(employee.pf_enabled),
    pf_amount: toInputValue(employee.pf_amount),
    esi_enabled: Boolean(employee.esi_enabled),
    esi_amount: toInputValue(employee.esi_amount),
    insurance_enabled: Boolean(employee.insurance_enabled),
    insurance_amount: toInputValue(employee.insurance_amount),
    pt_amount: toInputValue(employee.pt_amount),
    tds_amount: toInputValue(employee.tds_amount),
    other_deductions: toInputValue(employee.other_deductions),
    bank_name: employee.bank_name ?? '',
    bank_account_no: employee.bank_account_no ?? '',
    ifsc_code: employee.ifsc_code ?? '',
    pan_number: employee.pan_number ?? '',
  }
}

function SectionHeading({ number, title, description, action }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700">
          {number}
        </span>
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{description}</p>
        </div>
      </div>
      {action}
    </div>
  )
}

function Field({ label, htmlFor, required = false, error, hint, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className={labelClass}>
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <div className="mt-1.5">{children}</div>
      {hint && !error && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  )
}

function ToggleSwitch({ checked, onChange, label, description }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className="flex items-start gap-3 text-left"
    >
      <span
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-blue-600' : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0.5'
          }`}
        />
      </span>
      <span>
        <span className="block text-sm font-medium text-slate-700">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-slate-500">{description}</span>}
      </span>
    </button>
  )
}

export default function EmployeeDrawer({ isOpen, employee, onClose, onSaved }) {
  const [form, setForm] = useState({ ...emptyForm })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isVisible, setIsVisible] = useState(false)
  const scrollRef = useRef(null)

  const isEditing = Boolean(employee?.id)
  const preview = calculateEmployeePreview(form)

  useEffect(() => {
    if (isOpen) {
      setForm(employeeToForm(employee))
      setErrors({})
      setError('')
      setIsSaving(false)
      const frame = requestAnimationFrame(() => setIsVisible(true))
      return () => cancelAnimationFrame(frame)
    }

    setIsVisible(false)
    return undefined
  }, [isOpen, employee])

  useEffect(() => {
    if (!isOpen) {
      return undefined
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !isSaving) {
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
  }, [isOpen, isSaving, onClose])

  useEffect(() => {
    if (error && scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }, [error])

  function requestClose() {
    if (isSaving) {
      return
    }
    onClose()
  }

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
    setError('')
  }

  function toggleField(name) {
    setForm((current) => ({ ...current, [name]: !current[name] }))
    setError('')
  }

  function handleAutoSplit() {
    const gross = toNumber(form.monthly_gross)

    if (gross <= 0) {
      setError('Enter a valid monthly gross before using auto-split.')
      return
    }

    const basic = Number((gross * 0.5).toFixed(2))
    const hra = Number((gross * 0.2).toFixed(2))
    const otherAllowances = Number((gross - basic - hra).toFixed(2))

    setForm((current) => ({
      ...current,
      basic_salary: String(basic),
      hra: String(hra),
      other_allowances: String(otherAllowances),
    }))
    setErrors((current) => ({
      ...current,
      basic_salary: undefined,
      hra: undefined,
      other_allowances: undefined,
    }))
    setError('')
  }

  function validate() {
    const nextErrors = {}

    if (!form.employee_code.trim()) {
      nextErrors.employee_code = 'Employee code is required.'
    }

    if (!form.full_name.trim()) {
      nextErrors.full_name = 'Full name is required.'
    }

    if (!form.company.trim()) {
      nextErrors.company = 'Company is required.'
    }

    if (
      form.monthly_gross === '' ||
      !Number.isFinite(Number(form.monthly_gross)) ||
      Number(form.monthly_gross) < 0
    ) {
      nextErrors.monthly_gross = 'Enter a valid monthly gross.'
    }

    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      nextErrors.email = 'Enter a valid email address.'
    }

    const amountFields = [
      { field: 'basic_salary', enabled: true },
      { field: 'hra', enabled: true },
      { field: 'other_allowances', enabled: true },
      { field: 'pf_amount', enabled: form.pf_enabled },
      { field: 'esi_amount', enabled: form.esi_enabled },
      { field: 'insurance_amount', enabled: form.insurance_enabled },
      { field: 'pt_amount', enabled: true },
      { field: 'tds_amount', enabled: true },
      { field: 'other_deductions', enabled: true },
    ]

    amountFields.forEach(({ field, enabled }) => {
      if (
        enabled &&
        form[field] !== '' &&
        (!Number.isFinite(Number(form[field])) || Number(form[field]) < 0)
      ) {
        nextErrors[field] = 'Enter a valid amount.'
      }
    })

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (!validate()) {
      setError('Please fix the highlighted fields below.')
      return
    }

    if (!supabase) {
      setError('Supabase is not configured. Please add your .env credentials.')
      return
    }

    setIsSaving(true)

    const payload = {
      employee_code: form.employee_code.trim(),
      full_name: form.full_name.trim(),
      email: form.email.trim() || null,
      company: form.company.trim(),
      employment_type: form.employment_type,
      designation: form.designation.trim() || null,
      monthly_gross: toNumber(form.monthly_gross),
      basic_salary: toNumber(form.basic_salary),
      hra: toNumber(form.hra),
      other_allowances: toNumber(form.other_allowances),
      pf_enabled: form.pf_enabled,
      pf_amount: form.pf_enabled ? toNumber(form.pf_amount) : 0,
      esi_enabled: form.esi_enabled,
      esi_amount: form.esi_enabled ? toNumber(form.esi_amount) : 0,
      insurance_enabled: form.insurance_enabled,
      insurance_amount: form.insurance_enabled ? toNumber(form.insurance_amount) : 0,
      pt_amount: toNumber(form.pt_amount),
      tds_amount: toNumber(form.tds_amount),
      other_deductions: toNumber(form.other_deductions),
      bank_name: form.bank_name.trim() || null,
      bank_account_no: form.bank_account_no.trim() || null,
      ifsc_code: form.ifsc_code.trim() || null,
      pan_number: form.pan_number.trim() || null,
      is_active: form.is_active,
    }

    const query = isEditing
      ? supabase.from('employees').update(payload).eq('id', employee.id)
      : supabase.from('employees').insert(payload)

    const { error: saveError } = await query

    if (saveError) {
      setIsSaving(false)

      if (saveError.code === '23505') {
        setError('Employee code already exists. Please use a unique code.')
      } else if (
        saveError.code === '42501' ||
        saveError.message?.includes('row-level security')
      ) {
        setError('You do not have permission to save an employee for this company.')
      } else {
        setError(saveError.message || 'Unable to save the employee. Please try again.')
      }
      return
    }

    try {
      await onSaved?.()
    } finally {
      setIsSaving(false)
      onClose()
    }
  }

  if (!isOpen) {
    return null
  }


  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={requestClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="employee-drawer-title"
        className={`absolute inset-y-0 right-0 flex w-full max-w-xl flex-col bg-white shadow-2xl transition-transform duration-300 ease-out ${
          isVisible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-6">
          <div>
            <h2 id="employee-drawer-title" className="text-lg font-semibold text-slate-900">
              {isEditing ? 'Edit Employee' : 'Add Employee'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {isEditing
                ? 'Update compensation and assignment details.'
                : 'Create a new employee and salary profile.'}
            </p>
          </div>
          <button
            type="button"
            onClick={requestClose}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div ref={scrollRef} className="flex-1 space-y-8 overflow-y-auto px-6 py-6">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <section>
              <SectionHeading
                number="1"
                title="Basic & Assignment Details"
                description="Identity, company, and employment status."
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Employee Code"
                  htmlFor="employee_code"
                  required
                  error={errors.employee_code}
                >
                  <input
                    id="employee_code"
                    name="employee_code"
                    value={form.employee_code}
                    onChange={handleChange}
                    placeholder="AT-1001"
                    className={inputClass}
                  />
                </Field>

                <Field label="Full Name" htmlFor="full_name" required error={errors.full_name}>
                  <input
                    id="full_name"
                    name="full_name"
                    value={form.full_name}
                    onChange={handleChange}
                    placeholder="Employee full name"
                    className={inputClass}
                  />
                </Field>

                <Field label="Email" htmlFor="email" error={errors.email}>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="employee@company.com"
                    className={inputClass}
                  />
                </Field>

                <Field label="Company" htmlFor="company" required error={errors.company}>
                  <input
                    id="company"
                    name="company"
                    list="company-options"
                    value={form.company}
                    onChange={handleChange}
                    placeholder="In-house, Zensar, Infosys"
                    className={inputClass}
                  />
                  <datalist id="company-options">
                    <option value="In-house" />
                    <option value="Zensar" />
                    <option value="Infosys" />
                  </datalist>
                </Field>

                <Field label="Employment Type" htmlFor="employment_type">
                  <select
                    id="employment_type"
                    name="employment_type"
                    value={form.employment_type}
                    onChange={handleChange}
                    className={inputClass}
                  >
                    <option value="In-house">In-house</option>
                    <option value="Contract">Contract</option>
                  </select>
                </Field>

                <Field label="Designation" htmlFor="designation">
                  <input
                    id="designation"
                    name="designation"
                    value={form.designation}
                    onChange={handleChange}
                    placeholder="e.g. Software Engineer"
                    className={inputClass}
                  />
                </Field>
              </div>

              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <ToggleSwitch
                  checked={form.is_active}
                  onChange={() => toggleField('is_active')}
                  label="Active employee"
                  description="Inactive employees stay in history but are excluded from payroll."
                />
              </div>
            </section>


            <section>
              <SectionHeading
                number="2"
                title="Monthly Compensation Structure (Earnings)"
                description="Set the gross salary and earning split."
                action={
                  <button
                    type="button"
                    onClick={handleAutoSplit}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    Auto-split 50/20/30
                  </button>
                }
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Monthly Gross (₹)"
                  htmlFor="monthly_gross"
                  required
                  error={errors.monthly_gross}
                >
                  <input
                    id="monthly_gross"
                    name="monthly_gross"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={form.monthly_gross}
                    onChange={handleChange}
                    placeholder="85000"
                    className={inputClass}
                  />
                </Field>

                <Field label="Basic Salary (₹)" htmlFor="basic_salary" error={errors.basic_salary}>
                  <input
                    id="basic_salary"
                    name="basic_salary"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={form.basic_salary}
                    onChange={handleChange}
                    placeholder="42500"
                    className={inputClass}
                  />
                </Field>

                <Field label="HRA (₹)" htmlFor="hra" error={errors.hra}>
                  <input
                    id="hra"
                    name="hra"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={form.hra}
                    onChange={handleChange}
                    placeholder="17000"
                    className={inputClass}
                  />
                </Field>

                <Field
                  label="Other Allowances (₹)"
                  htmlFor="other_allowances"
                  error={errors.other_allowances}
                >
                  <input
                    id="other_allowances"
                    name="other_allowances"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={form.other_allowances}
                    onChange={handleChange}
                    placeholder="25500"
                    className={inputClass}
                  />
                </Field>
              </div>
            </section>


            <section>
              <SectionHeading
                number="3"
                title="Statutory Deductions & Benefits"
                description="Toggle benefits and enter the monthly deduction amounts."
              />

              <div className="space-y-3">
                {[
                  {
                    key: 'pf',
                    label: 'Provident Fund (PF)',
                    description: 'Employee PF contribution.',
                  },
                  {
                    key: 'esi',
                    label: 'ESI',
                    description: 'Employee State Insurance contribution.',
                  },
                  {
                    key: 'insurance',
                    label: 'Insurance',
                    description: 'Group / medical insurance premium.',
                  },
                ].map((item) => (
                  <div key={item.key} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <ToggleSwitch
                        checked={form[`${item.key}_enabled`]}
                        onChange={() => toggleField(`${item.key}_enabled`)}
                        label={item.label}
                        description={item.description}
                      />
                      <div className="w-full shrink-0 sm:w-32">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          aria-label={`${item.label} amount`}
                          name={`${item.key}_amount`}
                          value={form[`${item.key}_amount`]}
                          onChange={handleChange}
                          disabled={!form[`${item.key}_enabled`]}
                          placeholder="0"
                          className={inputClass}
                        />
                      </div>
                    </div>
                    {errors[`${item.key}_amount`] && (
                      <p className="mt-2 text-xs font-medium text-red-600">
                        {errors[`${item.key}_amount`]}
                      </p>
                    )}
                  </div>
                ))}
              </div>


              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <Field
                  label="Professional Tax (₹)"
                  htmlFor="pt_amount"
                  error={errors.pt_amount}
                >
                  <input
                    id="pt_amount"
                    name="pt_amount"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={form.pt_amount}
                    onChange={handleChange}
                    placeholder="200"
                    className={inputClass}
                  />
                </Field>

                <Field label="Monthly TDS (₹)" htmlFor="tds_amount" error={errors.tds_amount}>
                  <input
                    id="tds_amount"
                    name="tds_amount"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={form.tds_amount}
                    onChange={handleChange}
                    placeholder="0"
                    className={inputClass}
                  />
                </Field>

                <Field
                  label="Other Deductions (₹)"
                  htmlFor="other_deductions"
                  error={errors.other_deductions}
                >
                  <input
                    id="other_deductions"
                    name="other_deductions"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={form.other_deductions}
                    onChange={handleChange}
                    placeholder="0"
                    className={inputClass}
                  />
                </Field>
              </div>
            </section>

            <section>
              <SectionHeading
                number="4"
                title="Bank & Tax Details (Optional)"
                description="Used on payslips and for reimbursement records."
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Bank Name" htmlFor="bank_name">
                  <input
                    id="bank_name"
                    name="bank_name"
                    value={form.bank_name}
                    onChange={handleChange}
                    placeholder="HDFC Bank"
                    className={inputClass}
                  />
                </Field>

                <Field label="Bank Account No." htmlFor="bank_account_no">
                  <input
                    id="bank_account_no"
                    name="bank_account_no"
                    value={form.bank_account_no}
                    onChange={handleChange}
                    placeholder="Account number"
                    className={inputClass}
                  />
                </Field>

                <Field label="IFSC Code" htmlFor="ifsc_code">
                  <input
                    id="ifsc_code"
                    name="ifsc_code"
                    value={form.ifsc_code}
                    onChange={handleChange}
                    placeholder="HDFC0001234"
                    className={`${inputClass} uppercase`}
                  />
                </Field>

                <Field label="PAN Number" htmlFor="pan_number">
                  <input
                    id="pan_number"
                    name="pan_number"
                    value={form.pan_number}
                    onChange={handleChange}
                    placeholder="ABCDE1234F"
                    className={`${inputClass} uppercase`}
                  />
                </Field>
              </div>
            </section>
          </div>


          <div className="shrink-0 border-t border-slate-200 bg-slate-50 px-6 py-4">
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 sm:block">
                <p className="text-xs font-medium text-slate-500">Gross Earnings</p>
                <p className="text-sm font-semibold tabular-nums text-slate-900 sm:mt-1">
                  {formatINR(toNumber(form.monthly_gross))}
                </p>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 sm:block">
                <p className="text-xs font-medium text-slate-500">Total Deductions</p>
                <p className="text-sm font-semibold tabular-nums text-red-600 sm:mt-1">
                  {formatINR(preview.totalDeductions)}
                </p>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 sm:block">
                <p className="text-xs font-medium text-slate-500">
                  Estimated Net Monthly Payout
                </p>
                <p className="text-sm font-semibold tabular-nums text-emerald-700 sm:mt-1">
                  {formatINR(preview.estimatedNet)}
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={requestClose}
                disabled={isSaving}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSaving ? 'Saving…' : isEditing ? 'Update Employee' : 'Save Employee'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

