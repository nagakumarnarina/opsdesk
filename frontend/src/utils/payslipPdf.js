import { jsPDF } from 'jspdf'

export const COMPANY_NAME = 'OpsDesk Consultancy'

const PAGE_WIDTH = 210
const MARGIN = 15
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2

function round2(value) {
  const numeric = Number(value)

  if (!Number.isFinite(numeric)) {
    return 0
  }

  return Math.round(numeric * 100) / 100
}

export function formatPayrollMonth(value) {
  const [yearPart, monthPart] = String(value ?? '').split('-')
  const year = Number(yearPart)
  const month = Number(monthPart)

  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return String(value ?? '')
  }

  return new Date(year, month - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  })
}

function formatRs(amount) {
  const numeric = round2(amount)

  return `Rs. ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric)}`
}

function fitText(doc, value, maxWidth) {
  const text = String(value ?? '—') || '—'
  const lines = doc.splitTextToSize(text, maxWidth)

  return lines.length > 1 ? `${lines[0]}…` : lines[0]
}

export function buildPayslipData(employee = {}, payrollRecord = {}) {
  const totalMonthDays = Number(payrollRecord.total_month_days) || 0
  const workingDays = Number(payrollRecord.working_days) || 0
  const ratio = totalMonthDays > 0 ? workingDays / totalMonthDays : 0

  const proratedGross = round2(payrollRecord.prorated_gross)
  const basic = round2((Number(employee.basic_salary) || 0) * ratio)
  const hra = round2((Number(employee.hra) || 0) * ratio)
  const otherAllowances = round2((Number(employee.other_allowances) || 0) * ratio)

  const earnings = [
    {
      label: 'Prorated Gross Salary',
      amount: proratedGross,
      emphasis: true,
    },
  ]

  if (basic > 0) {
    earnings.push({ label: 'Basic (Prorated)', amount: basic })
  }

  if (hra > 0) {
    earnings.push({ label: 'HRA (Prorated)', amount: hra })
  }

  if (otherAllowances > 0) {
    earnings.push({ label: 'Other Allowances (Prorated)', amount: otherAllowances })
  }

  const breakdown = payrollRecord.deduction_breakdown ?? {}

  const deductions = [
    { label: 'PF', amount: round2(breakdown.pf) },
    { label: 'ESI', amount: round2(breakdown.esi) },
    { label: 'Insurance', amount: round2(breakdown.insurance) },
    { label: 'Professional Tax', amount: round2(breakdown.pt) },
    { label: 'TDS', amount: round2(breakdown.tds) },
    { label: 'Other Deductions', amount: round2(breakdown.other) },
  ]

  const computedDeductions = round2(
    deductions.reduce((sum, item) => sum + item.amount, 0),
  )
  const totalDeductions = round2(
    payrollRecord.total_deductions ?? computedDeductions,
  )
  const netPayable = round2(
    payrollRecord.net_payable ??
      Math.max(0, proratedGross - totalDeductions),
  )

  const employeeDetails = [
    { label: 'Employee Name', value: employee.full_name || '—' },
    { label: 'Employee ID', value: employee.employee_code || '—' },
    { label: 'Client/Company', value: employee.company || '—' },
    { label: 'Designation', value: employee.designation || '—' },
    { label: 'Employment Type', value: employee.employment_type || '—' },
    { label: 'PAN Number', value: employee.pan_number || '—' },
    { label: 'Bank Name', value: employee.bank_name || '—' },
    { label: 'Account No', value: employee.bank_account_no || '—' },
    { label: 'IFSC Code', value: employee.ifsc_code || '—' },
    {
      label: 'Attendance',
      value: `${workingDays} / ${totalMonthDays} days`,
    },
  ]

  return {
    employeeDetails,
    earnings,
    deductions,
    totalEarnings: proratedGross,
    totalDeductions,
    netPayable,
    monthLabel: formatPayrollMonth(payrollRecord.payroll_month),
    workingDays,
    totalMonthDays,
  }
}

export function generatePayslipPDF(employee, payrollRecord) {
  const data = buildPayslipData(employee, payrollRecord)
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })

  doc.setProperties({
    title: `Payslip - ${employee?.employee_code ?? ''} - ${payrollRecord?.payroll_month ?? ''}`,
    subject: 'Payslip',
    author: COMPANY_NAME,
    creator: COMPANY_NAME,
  })

  // Header band
  doc.setFillColor(15, 23, 42)
  doc.rect(0, 0, PAGE_WIDTH, 32, 'F')
  doc.setFillColor(37, 99, 235)
  doc.rect(0, 32, PAGE_WIDTH, 2, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.setTextColor(255, 255, 255)
  doc.text(COMPANY_NAME, MARGIN, 14)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(148, 163, 184)
  doc.text('Consultancy Portal', MARGIN, 20)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(191, 219, 254)
  doc.text(`PAYSLIP FOR ${data.monthLabel.toUpperCase()}`, MARGIN, 27)

  // Employee & bank details
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(100, 116, 139)
  doc.text('EMPLOYEE & BANK DETAILS', MARGIN, 41)

  doc.setFillColor(248, 250, 252)
  doc.setDrawColor(226, 232, 240)
  doc.roundedRect(MARGIN, 45, CONTENT_WIDTH, 50, 2, 2, 'FD')

  const leftDetails = data.employeeDetails.slice(0, 5)
  const rightDetails = data.employeeDetails.slice(5, 10)

  function drawDetailsColumn(items, x) {
    items.forEach((item, index) => {
      const y = 53 + index * 8.5

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.8)
      doc.setTextColor(100, 116, 139)
      doc.text(item.label.toUpperCase(), x, y)

      doc.setFont('helvetica', index === 0 ? 'bold' : 'normal')
      doc.setFontSize(8.8)
      doc.setTextColor(15, 23, 42)
      doc.text(fitText(doc, item.value, 78), x, y + 4.2)
    })
  }

  drawDetailsColumn(leftDetails, 20)
  drawDetailsColumn(rightDetails, 110)

  // Earnings & deductions
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(100, 116, 139)
  doc.text('EARNINGS & DEDUCTIONS', MARGIN, 104)


  const tableTop = 108
  const tableWidth = 86
  const leftX = MARGIN
  const rightX = MARGIN + tableWidth + 8
  const headerHeight = 8
  const rowHeight = 7.5
  const dataRowCount = 6
  const totalRowHeight = 9

  function drawTable(x, title, rows, totalLabel, totalAmount) {
    doc.setFillColor(37, 99, 235)
    doc.rect(x, tableTop, tableWidth, headerHeight, 'F')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(255, 255, 255)
    doc.text(title, x + 3, tableTop + 5.3)
    doc.text('AMOUNT', x + tableWidth - 3, tableTop + 5.3, { align: 'right' })

    for (let index = 0; index < dataRowCount; index += 1) {
      const rowY = tableTop + headerHeight + index * rowHeight

      if (index % 2 === 0) {
        doc.setFillColor(248, 250, 252)
        doc.rect(x, rowY, tableWidth, rowHeight, 'F')
      }

      const row = rows[index]

      if (!row) {
        continue
      }

      doc.setFont('helvetica', row.emphasis ? 'bold' : 'normal')
      doc.setFontSize(7.6)
      doc.setTextColor(51, 65, 85)
      doc.text(fitText(doc, row.label, 55), x + 3, rowY + 4.9)
      doc.setFont('helvetica', row.emphasis ? 'bold' : 'normal')
      doc.text(formatRs(row.amount), x + tableWidth - 3, rowY + 4.9, {
        align: 'right',
      })
    }

    const totalY = tableTop + headerHeight + dataRowCount * rowHeight

    doc.setFillColor(226, 232, 240)
    doc.rect(x, totalY, tableWidth, totalRowHeight, 'F')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(15, 23, 42)
    doc.text(totalLabel, x + 3, totalY + 5.8)
    doc.text(formatRs(totalAmount), x + tableWidth - 3, totalY + 5.8, {
      align: 'right',
    })

    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.2)
    doc.rect(
      x,
      tableTop,
      tableWidth,
      headerHeight + dataRowCount * rowHeight + totalRowHeight,
      'S',
    )
    doc.line(x, tableTop + headerHeight, x + tableWidth, tableTop + headerHeight)
    doc.line(x, totalY, x + tableWidth, totalY)
  }


  drawTable(leftX, 'EARNINGS', data.earnings, 'Total Earnings', data.totalEarnings)
  drawTable(
    rightX,
    'DEDUCTIONS',
    data.deductions,
    'Total Deductions',
    data.totalDeductions,
  )

  // Net payable box
  const netY =
    tableTop + headerHeight + dataRowCount * rowHeight + totalRowHeight + 10

  doc.setFillColor(239, 246, 255)
  doc.setDrawColor(191, 219, 254)
  doc.roundedRect(MARGIN, netY, CONTENT_WIDTH, 18, 2, 2, 'FD')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(29, 78, 216)
  doc.text('NET PAYABLE', MARGIN + 5, netY + 7)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(37, 99, 235)
  doc.text('Net pay after statutory deductions', MARGIN + 5, netY + 12)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.setTextColor(30, 58, 138)
  doc.text(formatRs(data.netPayable), MARGIN + CONTENT_WIDTH - 5, netY + 11, {
    align: 'right',
  })

  // Footer
  doc.setDrawColor(226, 232, 240)
  doc.setLineWidth(0.2)
  doc.line(MARGIN, 276, PAGE_WIDTH - MARGIN, 276)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(148, 163, 184)
  doc.text(
    'This is a computer-generated payslip and does not require a physical signature.',
    PAGE_WIDTH / 2,
    282,
    { align: 'center' },
  )

  return doc
}

export function downloadPayslipPDF(employee, payrollRecord) {
  const doc = generatePayslipPDF(employee, payrollRecord)
  const employeeCode = String(employee?.employee_code ?? 'employee').replace(
    /[^\w-]/g,
    '_',
  )
  const payrollMonth = String(payrollRecord?.payroll_month ?? 'month')

  doc.save(`Payslip_${employeeCode}_${payrollMonth}.pdf`)
}

