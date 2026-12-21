import { Document, Page, Text, View, renderToBuffer } from '@react-pdf/renderer'
import type { ReceiptDoc } from '@/lib/data/receipt'
import { s, kes, day } from './styles'
import { DocHeader, PartyBlock, DetailsBox, SignatureBlocks, DocFooter } from './layout'

function ReceiptPdf({ d }: { d: ReceiptDoc }) {
  const { receipt: r, customer: c, settings: st } = d
  const cols = [0.4, 1.8, 1.4, 1.4, 1.4]

  return (
    <Document title={`Receipt ${r.receipt_no}`} author={st.company_name}>
      <Page size="A4" style={s.page}>
        <View style={s.accentBar} fixed />
        <Text style={{ ...s.stamp, color: '#16A34A' }}>PAID</Text>
        <DocHeader st={st} title="RECEIPT" number={r.receipt_no} />

        <View style={[s.between, { marginBottom: 18 }]}>
          <PartyBlock
            label="Received from"
            name={c.full_name}
            lines={[`Customer No. ${c.customer_no}`, c.phone?.replace(/^254/, '0'), c.email]}
          />
          <DetailsBox items={[
            ['Receipt no.', r.receipt_no],
            ['Date received', day(r.receipt_date)],
            ['Customer a/c', c.customer_no],
            ...(r.method ? [['Method', r.method] as [string, string]] : []),
            ...(r.transaction_ref ? [['Transaction ref', r.transaction_ref] as [string, string]] : []),
          ]} />
        </View>

        <View style={s.th}>
          {['#', 'Invoice no.', 'Invoice total', 'This payment', 'Balance'].map((h, k) => (
            <Text key={h} style={[{ flex: cols[k] }, k > 1 ? s.right : {}]}>{h}</Text>
          ))}
        </View>
        {d.lines.map((l, i) => (
          <View key={l.id} style={s.tr} wrap={false}>
            <Text style={{ flex: cols[0] }}>{String(i + 1).padStart(2, '0')}</Text>
            <Text style={{ flex: cols[1] }}>{l.invoice_no}</Text>
            <Text style={[{ flex: cols[2] }, s.right]}>{kes(l.invoice_total)}</Text>
            <Text style={[{ flex: cols[3] }, s.right]}>{kes(l.this_payment)}</Text>
            <Text style={[{ flex: cols[4] }, s.right]}>{kes(l.balance)}</Text>
          </View>
        ))}

        <View style={{ alignSelf: 'flex-end', width: 220, marginTop: 10 }}>
          <View style={[s.between, { borderTopWidth: 1, borderTopColor: '#111', paddingTop: 4, marginTop: 2 }]}>
            <Text style={s.bold}>Total received</Text>
            <Text style={[s.bold, { fontSize: 11 }]}>{kes(r.total_received)}</Text>
          </View>
        </View>

        {d.issuedBy && (
          <Text style={{ marginTop: 12, fontSize: 9 }}>Received by {d.issuedBy.full_name}.</Text>
        )}

        <SignatureBlocks leftLabel="For Terebra" rightLabel="Customer copy" st={st} />

        <DocFooter text="Confirms funds received into Terebra accounts." st={st} />
      </Page>
    </Document>
  )
}

export const renderReceiptPdf = (d: ReceiptDoc) => renderToBuffer(<ReceiptPdf d={d} />)
