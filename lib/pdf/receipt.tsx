import { Document, Image, Page, Text, View, renderToBuffer } from '@react-pdf/renderer'
import type { ReceiptDoc } from '@/lib/data/receipt'
import { s, kes, day } from './styles'
import { PartyBlock, DetailsBox, DocFooter } from './layout'
import { logoDataUri } from './logo'

function ReceiptPdf({ d }: { d: ReceiptDoc }) {
  const { receipt: r, customer: c, settings: st } = d
  const itemCols = [0.4, 3, 0.7, 1.3, 1.4]

  return (
    <Document title={`Receipt ${r.receipt_no}`} author={st.company_name}>
      <Page size="A4" style={s.page}>
        <View style={s.accentBar} fixed />
        <Text style={{ ...s.stamp, color: '#16A34A' }}>PAID</Text>
        <View style={s.header}>
          <View>
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            <Image src={st.logo_url || logoDataUri()} style={{ height: 36, maxWidth: 140, objectFit: 'contain' }} />
            <View style={{ marginTop: 6, fontSize: 8 }}>
              <Text style={s.muted}>
                {[st.phone, st.email, st.website].filter(Boolean).join('  ·  ')}
              </Text>
            </View>
          </View>
          <View>
            <Text style={s.title}>RECEIPT</Text>
            <Text style={[s.right, s.headingBold, { fontSize: 12, marginTop: 2 }]}>{r.receipt_no}</Text>
          </View>
        </View>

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

        {d.items.length > 0 && (
          <>
            <Text style={[s.label, { marginBottom: 6 }]}>Items</Text>
            <View style={s.th}>
              {['#', 'Description', 'Qty', 'Unit price', 'Amount'].map((h, k) => (
                <Text key={h} style={[{ flex: itemCols[k] }, k > 1 ? s.right : {}]}>{h}</Text>
              ))}
            </View>
            {d.items.map((item, i) => (
              <View key={i} style={s.tr} wrap={false}>
                <Text style={{ flex: itemCols[0] }}>{String(i + 1).padStart(2, '0')}</Text>
                <Text style={{ flex: itemCols[1] }}>{item.description}</Text>
                <Text style={[{ flex: itemCols[2] }, s.right]}>{item.qty}</Text>
                <Text style={[{ flex: itemCols[3] }, s.right]}>{kes(item.unit_price)}</Text>
                <Text style={[{ flex: itemCols[4] }, s.right]}>{kes(item.line_total)}</Text>
              </View>
            ))}
          </>
        )}

        <View style={{ alignSelf: 'flex-end', width: 220, marginTop: 10 }}>
          {d.lines.map((l) => (
            <View key={l.id} style={[s.between, { paddingVertical: 2 }]}>
              <Text style={s.muted}>{l.invoice_no}</Text>
              <Text>{kes(l.this_payment)}</Text>
            </View>
          ))}
          <View style={[s.between, { borderTopWidth: 1, borderTopColor: '#111', paddingTop: 4, marginTop: 2 }]}>
            <Text style={s.bold}>Total received</Text>
            <Text style={[s.bold, { fontSize: 11 }]}>{kes(r.total_received)}</Text>
          </View>
        </View>

        {d.issuedBy && (
          <Text style={{ marginTop: 12, fontSize: 9 }}>Received by {d.issuedBy.full_name}.</Text>
        )}

        <View style={{ marginTop: 30, width: '45%' }} wrap={false}>
          <Text style={[s.label, { marginBottom: 0 }]}>For Terebra</Text>
          {st.signature_url && (
            // eslint-disable-next-line jsx-a11y/alt-text
            <Image src={st.signature_url} style={{ height: 36, maxWidth: 100, objectFit: 'contain', marginTop: 4 }} />
          )}
          <Text style={{ marginTop: 4, fontSize: 8.5 }}>Elijah Njoroge Kang&apos;ara</Text>
          <Text style={{ fontSize: 8, color: '#6B7280' }}>Managing Director</Text>
          {st.stamp_url && (
            // eslint-disable-next-line jsx-a11y/alt-text
            <Image src={st.stamp_url} style={{ height: 40, maxWidth: 60, objectFit: 'contain', marginTop: 4 }} />
          )}
        </View>

        <DocFooter text="Confirms funds received into Terebra accounts." st={st} />
      </Page>
    </Document>
  )
}

export const renderReceiptPdf = (d: ReceiptDoc) => renderToBuffer(<ReceiptPdf d={d} />)
