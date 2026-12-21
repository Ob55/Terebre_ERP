import { Document, Page, Text, View, renderToBuffer } from '@react-pdf/renderer'
import type { QuotationDoc } from '@/lib/data/quotation'
import { s, kes, day } from './styles'
import { DocHeader, PartyBlock, DetailsBox, TaxStatusLine, SignatureBlocks, DocFooter } from './layout'

function QuotationPdf({ d }: { d: QuotationDoc }) {
  const { quote: q, customer: c, settings: st } = d
  const cols = [0.4, 3, 0.7, 0.7, 1.2, 1.4]
  const hasCustomMix = d.lines.some((l) => l.custom_mix_id)

  return (
    <Document title={`Quotation ${q.quote_no}`} author={st.company_name}>
      <Page size="A4" style={s.page}>
        <View style={s.accentBar} fixed />
        <DocHeader st={st} title="QUOTATION" number={q.quote_no} />

        <View style={[s.between, { marginBottom: 18 }]}>
          <PartyBlock
            label="Prepared for"
            name={c.full_name}
            lines={[`Customer No. ${c.customer_no}`, c.phone?.replace(/^254/, '0'), c.email, c.location]}
          />
          <DetailsBox items={[
            ['Quote no.', q.quote_no],
            ['Date', day(q.quote_date)],
            ['Valid until', day(q.valid_until)],
            ...(d.preparedBy ? [['Prepared by', d.preparedBy.full_name] as [string, string]] : []),
          ]} />
        </View>

        <View style={s.th}>
          {['#', 'Description', 'Unit', 'Qty', 'Unit price', 'Amount'].map((h, k) => (
            <Text key={h} style={[{ flex: cols[k] }, k > 2 ? s.right : {}]}>{h}</Text>
          ))}
        </View>
        {d.lines.map((l, i) => (
          <View key={l.id} style={s.tr} wrap={false}>
            <Text style={{ flex: cols[0] }}>{String(i + 1).padStart(2, '0')}</Text>
            <Text style={{ flex: cols[1] }}>{l.description}</Text>
            <Text style={{ flex: cols[2] }}>{l.unit}</Text>
            <Text style={[{ flex: cols[3] }, s.right]}>{Number(l.qty)}</Text>
            <Text style={[{ flex: cols[4] }, s.right]}>{kes(l.unit_price)}</Text>
            <Text style={[{ flex: cols[5] }, s.right]}>{kes(l.line_total)}</Text>
          </View>
        ))}

        <TaxStatusLine st={st} />

        <View style={{ alignSelf: 'flex-end', width: 220, marginTop: 10 }}>
          {[
            ['Subtotal', kes(q.subtotal)],
            ...(Number(q.discount) ? [['Discount', '- ' + kes(q.discount)]] : []),
            ...(Number(q.delivery_fee) ? [['Delivery', kes(q.delivery_fee)]] : []),
          ].map(([k, v]) => (
            <View key={k} style={[s.between, { paddingVertical: 2 }]}><Text style={s.muted}>{k}</Text><Text>{v}</Text></View>
          ))}
          <View style={[s.between, { borderTopWidth: 1, borderTopColor: '#111', paddingTop: 4, marginTop: 2 }]}>
            <Text style={s.bold}>Total</Text><Text style={[s.bold, { fontSize: 11 }]}>{kes(q.total)}</Text>
          </View>
        </View>

        <View style={{ marginTop: 16, fontSize: 8.5, color: '#374151' }} wrap={false}>
          <Text style={[s.bold, { marginBottom: 3 }]}>Terms</Text>
          <Text>Prices in KES, valid until {day(q.valid_until)}.</Text>
          <Text>Payment due within 7 days of invoice.</Text>
          {hasCustomMix && <Text>Custom mixes prepared once the order is confirmed.</Text>}
          {hasCustomMix && <Text>Formulated by Dr. Jack Githae.</Text>}
          <Text>Supply subject to stock and lead times.</Text>
        </View>

        <SignatureBlocks leftLabel="For Terebra" rightLabel="Customer acceptance" st={st} />

        <DocFooter text="Sign and return to confirm your order." st={st} />
      </Page>
    </Document>
  )
}

export const renderQuotationPdf = (d: QuotationDoc) => renderToBuffer(<QuotationPdf d={d} />)
