import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Eye, EyeOff, Loader2, X } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'

const inputClass =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400'

const labelClass = 'block text-sm font-medium text-slate-700'

const MODULE_OPTIONS = [
  {
    key: 'payroll',
    label: 'Payroll',
    description: 'Monthly payroll, employees, and payslips.',
    disabled: false,
  },
  {
    key: 'recruitment',
    label: 'Recruitment',
    description: 'Coming soon',
    disabled: true,
  },
  {
    key: 'hr',
    label: 'HR',
    description: 'Coming soon',
    disabled: true,
  },
]

function blankForm() {
  return {
    full_name: '',
    username_or_email: '',
    password: '',
    is_superuser: false,
    modules: ['payroll'],
    all_companies: true,
    companies_input: '',
    is_active: true,
  }
}

function parseCompanies(value) {
  const companies = value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

  return Array.from(new Set(companies))
}

function profileToForm(profile) {
  const base = blankForm()

  if (!profile) {
    return base
  }

  const modules =
    Array.isArray(profile.modules) && profile.modules.length > 0
      ? profile.modules
      : ['payroll']
  const companies =
    Array.isArray(profile.companies) && profile.companies.length > 0
      ? profile.companies
      : ['ALL']
  const allCompanies = companies.includes('ALL')

  return {
    ...base,
    full_name: profile.full_name ?? '',
    username_or_email: profile.email ?? '',
    is_superuser: Boolean(profile.is_superuser),
    modules,
    all_companies: allCompanies,
    companies_input: allCompanies ? '' : companies.join(', '),
    is_active: profile.is_active ?? true,
  }
}

async function resolveFunctionError(error) {
  const fallback = error?.message || 'Unable to create the user.'

  if (error?.context && typeof error.context.json === 'function') {
    try {
      const payload = await error.context.json()
      if (payload?.error) {
        return payload.error
      }
    } catch {
      // Ignore body parsing errors and fall through to the message checks.
    }
  }

  const message = fallback.toLowerCase()

  if (
    message.includes('failed to send a request to the edge function') ||
    message.includes('failed to fetch') ||
    message.includes('edge function returned a non-2xx status code') ||
    message.includes('not found') ||
    message.includes('404') ||
    message.includes('network')
  ) {
    return 'The create-user Edge Function is not deployed yet. Deploy it with "supabase functions deploy create-user" and try again.'
  }

  return fallback
}

function SectionHeading({ title, description }) {
  return (
    <div className="mb-3">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-0.5 text-xs text-slate-500">{description}</p>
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

function ToggleSwitch({ checked, onChange, label, description, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      disabled={disabled}
      className={`flex items-start gap-3 text-left ${
        disabled ? 'cursor-not-allowed opacity-60' : ''
      }`}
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

export default function UserDrawer({
  isOpen,
  profile,
  currentUserId,
  onClose,
  onSaved,
}) {
  const [form, setForm] = useState(blankForm)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isVisible, setIsVisible] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const scrollRef = useRef(null)

  const isEditing = Boolean(profile?.id)
  const editingSelf = isEditing && profile?.id === currentUserId

  useEffect(() => {
    if (isOpen) {
      setForm(profileToForm(profile))
      setErrors({})
      setError('')
      setIsSaving(false)
      setShowPassword(false)
      const frame = requestAnimationFrame(() => setIsVisible(true))
      return () => cancelAnimationFrame(frame)
    }

    setIsVisible(false)
    return undefined
  }, [isOpen, profile])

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

  function toggleSuperuser() {
    setForm((current) => ({ ...current, is_superuser: !current.is_superuser }))
    setError('')
  }

  function toggleModule(moduleKey) {
    setForm((current) => {
      const hasModule = current.modules.includes(moduleKey)
      const modules = hasModule
        ? current.modules.filter((item) => item !== moduleKey)
        : [...current.modules, moduleKey]

      return { ...current, modules }
    })
    setErrors((current) => ({ ...current, modules: undefined }))
    setError('')
  }

  function toggleAllCompanies() {
    setForm((current) => ({ ...current, all_companies: !current.all_companies }))
    setErrors((current) => ({ ...current, companies_input: undefined }))
    setError('')
  }

  function toggleActive() {
    if (editingSelf) {
      return
    }

    setForm((current) => ({ ...current, is_active: !current.is_active }))
    setError('')
  }

  function validate() {
    const nextErrors = {}

    if (!form.full_name.trim()) {
      nextErrors.full_name = 'Full name is required.'
    }

    if (!isEditing) {
      if (!form.username_or_email.trim()) {
        nextErrors.username_or_email = 'Username or email is required.'
      }

      if (!form.password) {
        nextErrors.password = 'Temporary password is required.'
      } else if (form.password.length < 6) {
        nextErrors.password = 'Password must be at least 6 characters.'
      }
    }

    if (form.modules.length === 0) {
      nextErrors.modules = 'Select at least one module.'
    }

    if (!form.all_companies && parseCompanies(form.companies_input).length === 0) {
      nextErrors.companies_input = 'Add at least one company or select ALL Companies.'
    }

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

    const companies = form.all_companies ? ['ALL'] : parseCompanies(form.companies_input)

    if (isEditing) {
      const { error: updateError } = await supabase
        .from('user_profiles')
        .update({
          full_name: form.full_name.trim(),
          is_superuser: form.is_superuser,
          modules: form.modules,
          companies,
          is_active: editingSelf ? profile.is_active : form.is_active,
        })
        .eq('id', profile.id)

      if (updateError) {
        setIsSaving(false)

        if (
          updateError.code === '42501' ||
          updateError.message?.includes('row-level security')
        ) {
          setError('You do not have permission to update this user.')
        } else {
          setError(updateError.message || 'Unable to update the user.')
        }
        return
      }

      try {
        await onSaved?.()
      } finally {
        setIsSaving(false)
        onClose()
      }
      return
    }

    const { error: invokeError } = await supabase.functions.invoke('create-user', {
      body: {
        full_name: form.full_name.trim(),
        username_or_email: form.username_or_email.trim(),
        password: form.password,
        is_superuser: form.is_superuser,
        modules: form.modules,
        companies,
      },
    })

    if (invokeError) {
      setIsSaving(false)
      setError(await resolveFunctionError(invokeError))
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
        aria-labelledby="user-drawer-title"
        className={`absolute inset-y-0 right-0 flex w-full max-w-lg flex-col bg-white shadow-2xl transition-transform duration-300 ease-out ${
          isVisible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-6">
          <div>
            <h2 id="user-drawer-title" className="text-lg font-semibold text-slate-900">
              {isEditing ? 'Edit User' : 'Add User'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {isEditing
                ? 'Update role, module, company, and status access.'
                : 'Create a portal account with scoped access.'}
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
          <div ref={scrollRef} className="flex-1 space-y-7 overflow-y-auto px-6 py-6">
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
                title="User Details"
                description="Identity and sign-in credentials for the portal account."
              />

              <div className="space-y-4">
                <Field label="Full Name" htmlFor="full_name" required error={errors.full_name}>
                  <input
                    id="full_name"
                    name="full_name"
                    value={form.full_name}
                    onChange={handleChange}
                    placeholder="Naga Kumar"
                    autoComplete="name"
                    className={inputClass}
                  />
                </Field>

                {!isEditing ? (
                  <>
                    <Field
                      label="Username or Email"
                      htmlFor="username_or_email"
                      required
                      error={errors.username_or_email}
                      hint="A username without @ gets @opsdesk.local automatically."
                    >
                      <input
                        id="username_or_email"
                        name="username_or_email"
                        value={form.username_or_email}
                        onChange={handleChange}
                        placeholder="nagakumar"
                        autoComplete="off"
                        className={inputClass}
                      />
                    </Field>

                    <Field
                      label="Temporary Password"
                      htmlFor="password"
                      required
                      error={errors.password}
                      hint="Minimum 6 characters. Share it securely with the user."
                    >
                      <div className="relative">
                        <input
                          id="password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          value={form.password}
                          onChange={handleChange}
                          placeholder="Temporary password"
                          autoComplete="new-password"
                          className={`${inputClass} pr-10`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((current) => !current)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </Field>
                  </>
                ) : (
                  <Field label="Username / Email" htmlFor="readonly_email">
                    <input
                      id="readonly_email"
                      value={profile?.email ?? ''}
                      readOnly
                      className={`${inputClass} bg-slate-50`}
                    />
                  </Field>
                )}
              </div>
            </section>


            <section>
              <SectionHeading
                title="Role"
                description="Superusers can access every module and manage portal users."
              />

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <ToggleSwitch
                  checked={form.is_superuser}
                  onChange={toggleSuperuser}
                  label="Superuser"
                  description="Grants full administrative access, including User Management."
                />
              </div>
            </section>

            <section>
              <SectionHeading
                title="Modules"
                description="Choose which OpsDesk modules this user can access."
              />

              <div className="space-y-2">
                {MODULE_OPTIONS.map((option) => (
                  <label
                    key={option.key}
                    className={`flex items-start gap-3 rounded-lg border border-slate-200 p-3 transition ${
                      option.disabled
                        ? 'cursor-not-allowed bg-slate-50'
                        : 'cursor-pointer hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={form.modules.includes(option.key)}
                      onChange={() => toggleModule(option.key)}
                      disabled={option.disabled}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:cursor-not-allowed"
                    />
                    <span>
                      <span className="flex items-center gap-2">
                        <span
                          className={`text-sm font-medium ${
                            option.disabled ? 'text-slate-400' : 'text-slate-700'
                          }`}
                        >
                          {option.label}
                        </span>
                        {option.disabled && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                            Coming Soon
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {option.description}
                      </span>
                    </span>
                  </label>
                ))}
              </div>

              {errors.modules && (
                <p className="mt-1 text-xs font-medium text-red-600">{errors.modules}</p>
              )}
            </section>


            <section>
              <SectionHeading
                title="Company Access"
                description="Limit payroll visibility to specific client companies."
              />

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <ToggleSwitch
                  checked={form.all_companies}
                  onChange={toggleAllCompanies}
                  label="ALL Companies"
                  description="When enabled, this user can access employees from every company."
                />
              </div>

              {!form.all_companies && (
                <div className="mt-3">
                  <Field
                    label="Specific Companies"
                    htmlFor="companies_input"
                    error={errors.companies_input}
                    hint="Separate multiple company names with commas."
                  >
                    <input
                      id="companies_input"
                      name="companies_input"
                      value={form.companies_input}
                      onChange={handleChange}
                      placeholder="Infosys, Zensar"
                      className={inputClass}
                    />
                  </Field>
                </div>
              )}
            </section>

            {isEditing && (
              <section>
                <SectionHeading
                  title="Account Status"
                  description="Control whether this user can sign in."
                />

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <ToggleSwitch
                    checked={form.is_active}
                    onChange={toggleActive}
                    disabled={editingSelf}
                    label="Active account"
                    description={
                      editingSelf
                        ? 'You cannot deactivate your own account.'
                        : 'Inactive users cannot sign in or access the portal.'
                    }
                  />
                </div>
              </section>
            )}
          </div>

          <div className="shrink-0 border-t border-slate-200 bg-slate-50 px-6 py-4">
            <div className="flex items-center justify-end gap-3">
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
                {isSaving ? 'Saving…' : isEditing ? 'Update User' : 'Create User'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

