import { Document, Page, Text, View, renderToBuffer } from '@react-pdf/renderer'
import { s, kes } from './styles'
import { DocHeader, DocFooter } from './layout'

export type PayslipDoc = {
  payslip: {
    payslip_no: string; gross_pay: number; basic_salary: number
    house_allowance: number; transport_allowance: number; other_allowances: number
    nhif: number; nssf: number; paye: number; housing_levy: number
    other_deductions: number; advance_deduction: number; net_pay: number
  }
  staff: { full_name: string; email: string | null }
  period: string
  settings: { company_name: string; [k: string]: string | null }
}

function Row({ label, amount, bold }: { label: string; amount: number; bold?: boolean }) {
  return (
    <View style={s.tr}>
      <Text style={[{ flex: 2 }, bold ? s.bold : {}]}>{label}</Text>
      <Text style={[{ flex: 1 }, s.right, bold ? s.bold : {}]}>{kes(amount)}</Text>
    </View>
  )
}

function PayslipPdf({ d }: { d: PayslipDoc }) {
  const { payslip: p, staff, settings } = d
  const totalDeductions = p.nhif + p.nssf + p.paye + p.housing_levy + p.other_deductions + p.advance_deduction

  return (
    <Document title={`Payslip ${p.payslip_no}`} author={settings.company_name}>
      <Page size="A4" style={s.page}>
        <View style={s.accentBar} fixed />
        <DocHeader st={settings} title="PAYSLIP" number={p.payslip_no} />

        <View style={{ marginBottom: 18 }}>
          <Text style={[s.bold, { fontSize: 12 }]}>{staff.full_name}</Text>
          {staff.email && <Text>{staff.email}</Text>}
          <Text style={{ marginTop: 4 }}>Period: {d.period}</Text>
        </View>

        <View style={s.th}>
          <Text style={{ flex: 2 }}>Earnings</Text>
          <Text style={[{ flex: 1 }, s.right]}>Amount (Ksh)</Text>
        </View>
        <Row label="Basic Salary" amount={p.basic_salary} />
        {p.house_allowance > 0 && <Row label="House Allowance" amount={p.house_allowance} />}
        {p.transport_allowance > 0 && <Row label="Transport Allowance" amount={p.transport_allowance} />}
        {p.other_allowances > 0 && <Row label="Other Allowances" amount={p.other_allowances} />}
        <Row label="Gross Pay" amount={p.gross_pay} bold />

        <View style={[s.th, { marginTop: 14 }]}>
          <Text style={{ flex: 2 }}>Deductions</Text>
          <Text style={[{ flex: 1 }, s.right]}>Amount (Ksh)</Text>
        </View>
        {p.nhif > 0 && <Row label="NHIF" amount={p.nhif} />}
        {p.nssf > 0 && <Row label="NSSF" amount={p.nssf} />}
        {p.paye > 0 && <Row label="PAYE" amount={p.paye} />}
        {p.housing_levy > 0 && <Row label="Housing Levy" amount={p.housing_levy} />}
        {p.advance_deduction > 0 && <Row label="Advance Deduction" amount={p.advance_deduction} />}
        {p.other_deductions > 0 && <Row label="Other Deductions" amount={p.other_deductions} />}
        <Row label="Total Deductions" amount={totalDeductions} bold />

        <View style={[s.tr, { borderTopWidth: 2, borderTopColor: '#111714', marginTop: 14 }]}>
          <Text style={[{ flex: 2 }, s.headingBold, { fontSize: 13 }]}>Net Pay</Text>
          <Text style={[{ flex: 1 }, s.right, s.bold, { fontSize: 13 }]}>{kes(p.net_pay)}</Text>
        </View>

        <View style={{ marginTop: 30, padding: 10, backgroundColor: '#f5f5f5', borderRadius: 4 }}>
          <Text style={{ fontSize: 8, color: '#666' }}>This is a computer-generated document. No signature required.</Text>
        </View>

        <DocFooter st={settings} />
      </Page>
    </Document>
  )
}

export async function renderPayslip(doc: PayslipDoc): Promise<Buffer> {
  return renderToBuffer(<PayslipPdf d={doc} />)
}
