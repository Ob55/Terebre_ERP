import { Document, Page, Text, View } from '@react-pdf/renderer'
import { s } from '@/lib/pdf/styles'
import { DocHeader, DocFooter } from '@/lib/pdf/layout'

type St = {
  company_name: string
  postal_address?: string | null
  physical_address?: string | null
  phone?: string | null
  email?: string | null
  logo_url?: string | null
  kra_pin?: string | null
}

type Props = {
  supplier: { company_name: string; phone?: string | null; email?: string | null }
  invoices: { invoice_no: string; txn_date: string; total: number; status: string }[]
  payments: { payment_date: string; amount: number; reference?: string | null; status: string }[]
  from: string
  to: string
  st: St | null
}

function money(v: number | null | undefined) {
  return `KES ${(v ?? 0).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function fmt(d: string) {
  return new Date(d).toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function SupplierStatementDoc({ supplier, invoices, payments, from, to, st }: Props) {
  const totalInvoiced = invoices.reduce((s, i) => s + Number(i.total), 0)
  const totalPaid = payments.reduce((s, p) => s + Number(p.amount), 0)
  const balance = totalInvoiced - totalPaid
  const settings = st ?? { company_name: 'Terebra Agri Services' }

  return (
    <Document>
      <Page size="A4" style={s.page}>
        <DocHeader st={settings} title="Supplier Statement" number={supplier.company_name} />
        <View style={s.row}>
          <View>
            <Text style={s.bold}>{supplier.company_name}</Text>
            {supplier.phone && <Text style={s.muted}>{supplier.phone}</Text>}
            {supplier.email && <Text style={s.muted}>{supplier.email}</Text>}
          </View>
          <View>
            <Text style={s.muted}>Period: {fmt(from)} to {fmt(to)}</Text>
          </View>
        </View>

        <Text style={[s.bold, { marginTop: 12 }]}>Invoices</Text>
        <View style={s.tr}>
          <Text style={[s.th, { flex: 2 }]}>Invoice</Text>
          <Text style={[s.th, { flex: 2 }]}>Date</Text>
          <Text style={[s.th, { flex: 1 }]}>Status</Text>
          <Text style={[s.th, s.right, { flex: 2 }]}>Amount</Text>
        </View>
        {invoices.map((inv) => (
          <View key={inv.invoice_no} style={s.tr}>
            <Text style={{ flex: 2, fontSize: 9 }}>{inv.invoice_no}</Text>
            <Text style={{ flex: 2, fontSize: 9 }}>{fmt(inv.txn_date)}</Text>
            <Text style={{ flex: 1, fontSize: 9 }}>{inv.status}</Text>
            <Text style={[s.right, { flex: 2, fontSize: 9 }]}>{money(inv.total)}</Text>
          </View>
        ))}
        <View style={[s.tr, { borderTopWidth: 1, borderTopColor: '#000' }]}>
          <Text style={[s.bold, { flex: 5 }]}>Total invoiced</Text>
          <Text style={[s.bold, s.right, { flex: 2 }]}>{money(totalInvoiced)}</Text>
        </View>

        <Text style={[s.bold, { marginTop: 12 }]}>Payments</Text>
        <View style={s.tr}>
          <Text style={[s.th, { flex: 2 }]}>Date</Text>
          <Text style={[s.th, { flex: 2 }]}>Reference</Text>
          <Text style={[s.th, { flex: 1 }]}>Status</Text>
          <Text style={[s.th, s.right, { flex: 2 }]}>Amount</Text>
        </View>
        {payments.map((p, i) => (
          <View key={i} style={s.tr}>
            <Text style={{ flex: 2, fontSize: 9 }}>{fmt(p.payment_date)}</Text>
            <Text style={{ flex: 2, fontSize: 9 }}>{p.reference ?? '-'}</Text>
            <Text style={{ flex: 1, fontSize: 9 }}>{p.status}</Text>
            <Text style={[s.right, { flex: 2, fontSize: 9 }]}>{money(p.amount)}</Text>
          </View>
        ))}
        <View style={[s.tr, { borderTopWidth: 1, borderTopColor: '#000' }]}>
          <Text style={[s.bold, { flex: 5 }]}>Total paid</Text>
          <Text style={[s.bold, s.right, { flex: 2 }]}>{money(totalPaid)}</Text>
        </View>

        <View style={[s.between, { marginTop: 16, padding: 8, backgroundColor: '#f0f0f0' }]}>
          <Text style={s.bold}>Balance owing</Text>
          <Text style={s.headingBold}>{money(balance)}</Text>
        </View>

        <DocFooter st={settings} />
      </Page>
    </Document>
  )
}
