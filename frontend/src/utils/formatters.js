export function formatINR(amount) {
  const numeric = Number(amount)

  if (!Number.isFinite(numeric)) {
    return '₹0'
  }

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(numeric)
}

export function calculateEmployeePreview(emp = {}) {
  const toNumber = (value) => {
    const numeric = Number(value)
    return Number.isFinite(numeric) ? numeric : 0
  }

  const monthlyGross = toNumber(emp.monthly_gross)

  const rawDeductions =
    (emp.pf_enabled ? toNumber(emp.pf_amount) : 0) +
    (emp.esi_enabled ? toNumber(emp.esi_amount) : 0) +
    (emp.insurance_enabled ? toNumber(emp.insurance_amount) : 0) +
    toNumber(emp.pt_amount) +
    toNumber(emp.tds_amount) +
    toNumber(emp.other_deductions)

  const totalDeductions = Number(rawDeductions.toFixed(2))
  const estimatedNet = Math.max(0, Number((monthlyGross - totalDeductions).toFixed(2)))
  const dailyRate30 = monthlyGross / 30

  return {
    totalDeductions,
    estimatedNet,
    dailyRate30,
  }
}
