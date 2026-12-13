export function getDaysInMonth(yearMonth) {
  const [yearPart, monthPart] = String(yearMonth ?? '').split('-')
  const year = Number(yearPart)
  const month = Number(monthPart)

  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return 0
  }

  return new Date(year, month, 0).getDate()
}

export function getCurrentYearMonth() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')

  return `${year}-${month}`
}

export function calculateMonthlyPayroll(
  employee = {},
  workingDays = 0,
  totalMonthDays = 0,
) {
  const toNumber = (value) => {
    const numeric = Number(value)
    return Number.isFinite(numeric) ? numeric : 0
  }

  const monthlyGross = toNumber(employee.monthly_gross)
  const totalDays = toNumber(totalMonthDays)
  const workedDays = toNumber(workingDays)

  const proratedGross =
    totalDays > 0
      ? Math.round((monthlyGross / totalDays) * workedDays * 100) / 100
      : 0

  const deductionBreakdown = {
    pf: employee.pf_enabled ? toNumber(employee.pf_amount) : 0,
    esi: employee.esi_enabled ? toNumber(employee.esi_amount) : 0,
    insurance: employee.insurance_enabled ? toNumber(employee.insurance_amount) : 0,
    pt: toNumber(employee.pt_amount),
    tds: toNumber(employee.tds_amount),
    other: toNumber(employee.other_deductions),
  }

  const totalDeductions =
    Math.round(
      Object.values(deductionBreakdown).reduce((sum, value) => sum + value, 0) * 100,
    ) / 100

  const netPayable = Math.max(
    0,
    Math.round((proratedGross - totalDeductions) * 100) / 100,
  )

  return {
    proratedGross,
    deductionBreakdown,
    totalDeductions,
    netPayable,
  }
}
