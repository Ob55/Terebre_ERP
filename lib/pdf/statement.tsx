import { Document, Page, Text, View, renderToBuffer } from '@react-pdf/renderer'
import type { Statement } from '@/lib/data/statement'
import { s, kes, day } from './styles'

const KIND: Record<string, string> = { invoice: 'Invoice', payment: 'Payment', credit_note: 'Credit note' }

function StatementPdf({ d }: { d: Statement }) {
  const { customer: c, settings: st } = d
  const cols = [1.2, 1.1, 1.8, 1.3, 1.3, 1.4]
  return (
    <Document title={`Statement ${c.customer_no}`} author={st.company_name}>
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <View>
            <View style={s.brandRow}><Text style={s.logo}>T</Text><Text style={s.company}>{st.company_name}</Text></View>
            <View style={{ marginTop: 6 }}>
              {st.address && <Text style={s.muted}>{st.address}</Text>}
              {(st.phone || st.email) && <Text style={s.muted}>{[st.phone, st.email].filter(Boolean).join('  ·  ')}</Text>}
            </View>
          </View>
          <View>
            <Text style={s.title}>STATEMENT</Text>
            <Text style={[s.right, s.muted, { marginTop: 2 }]}>{day(d.from)} to {day(d.to)}</Text>
          </View>
        </View>

        <View style={[s.between, { marginBottom: 16 }]}>
          <View>
            <Text style={s.label}>Customer</Text>
            <Text style={s.bold}>{c.full_name}</Text>
            <Text>Customer No. {c.customer_no}</Text>
            <Text>{c.phone.replace(/^254/, '0')}</Text>
          </View>
          <View style={{ width: 200 }}>
            <View style={s.between}><Text style={s.muted}>Opening balance</Text><Text>{kes(d.opening)}</Text></View>
            <View style={[s.between, { marginTop: 3 }]}><Text style={s.bold}>Closing balance</Text><Text style={s.bold}>{kes(d.closing)}</Text></View>
          </View>
        </View>

        <View style={s.th}>
          {['Date', 'Type', 'Reference', 'Charges', 'Payments', 'Balance'].map((h, k) => (
            <Text key={h} style={[{ flex: cols[k] }, k >= 3 ? s.right : {}]}>{h}</Text>
          ))}
        </View>
        <View style={s.tr}>
          <Text style={{ flex: cols[0] }}>{day(d.from)}</Text>
          <Text style={{ flex: cols[1] + cols[2] + cols[3] + cols[4] }}>Opening balance</Text>
          <Text style={[{ flex: cols[5] }, s.right]}>{kes(d.opening)}</Text>
        </View>
        {d.rows.map((r, k) => (
          <View key={k} style={s.tr} wrap={false}>
            <Text style={{ flex: cols[0] }}>{day(r.txn_date)}</Text>
            <Text style={{ flex: cols[1] }}>{KIND[r.kind] ?? r.kind}</Text>
            <Text style={{ flex: cols[2] }}>{r.ref}</Text>
            <Text style={[{ flex: cols[3] }, s.right]}>{r.debit ? kes(r.debit) : ''}</Text>
            <Text style={[{ flex: cols[4] }, s.right]}>{r.credit ? kes(r.credit) : ''}</Text>
            <Text style={[{ flex: cols[5] }, s.right]}>{kes(r.balance)}</Text>
          </View>
        ))}

        {d.closing > 0 && st.paybill_no && (
          <View style={s.payBox} wrap={false}>
            <Text>Pay via M-Pesa Paybill <Text style={s.bold}>{st.paybill_no}</Text>, using the invoice number as the Account No.
              Your customer number <Text style={s.bold}>{c.customer_no}</Text> also works.</Text>
          </View>
        )}
        {d.closing < 0 && <Text style={{ marginTop: 12 }}>You have a credit of {kes(-d.closing)}, which will be applied to your next invoice.</Text>}
        <Text style={s.footer} fixed>{st.company_name}</Text>
      </Page>
    </Document>
  )
}

export const renderStatementPdf = (d: Statement) => renderToBuffer(<StatementPdf d={d} />)
