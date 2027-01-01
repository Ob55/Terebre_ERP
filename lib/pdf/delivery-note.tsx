import { Document, Page, Text, View, renderToBuffer } from '@react-pdf/renderer'
import type { DeliveryNoteDoc } from '@/lib/data/delivery-note'
import { s, day } from './styles'
import { DocHeader, PartyBlock, DetailsBox, SignatureBlocks, DocFooter } from './layout'

function DeliveryNotePdf({ d }: { d: DeliveryNoteDoc }) {
  const { dn, customer: c, settings: st } = d
  const cols = [0.4, 3, 0.7, 0.9, 0.9, 0.9]

  return (
    <Document title={`Delivery Note ${dn.dn_no}`} author={st.company_name}>
      <Page size="A4" style={s.page}>
        <View style={s.accentBar} fixed />
        <DocHeader st={st} title="DELIVERY NOTE" number={dn.dn_no} />

        <View style={[s.between, { marginBottom: 18 }]}>
          <PartyBlock
            label="Deliver to"
            name={c.full_name}
            lines={[
              dn.delivery_address ?? c.location,
              c.phone?.replace(/^254/, '0'),
              c.email,
            ]}
          />
          <DetailsBox items={[
            ['Delivery no.', dn.dn_no],
            ['Date', day(dn.delivery_date)],
            ...(d.invoice ? [['Invoice no.', d.invoice.invoice_no] as [string, string]] : []),
            // A patient may not read orders, so their own copy has none.
            ...(d.so ? [['Sales order', d.so.so_no] as [string, string]] : []),
            ...(dn.delivered_by ? [['Delivered by', dn.delivered_by] as [string, string]] : []),
          ]} />
        </View>

        <View style={s.th}>
          {['#', 'Description', 'Unit', 'Ordered', 'Delivered', 'Outstanding'].map((h, k) => (
            <Text key={h} style={[{ flex: cols[k] }, k > 2 ? s.right : {}]}>{h}</Text>
          ))}
        </View>
        {d.lines.map((l, i) => {
          const outstanding = Number(l.ordered) - Number(l.delivered)
          return (
            <View key={l.id} style={s.tr} wrap={false}>
              <Text style={{ flex: cols[0] }}>{String(i + 1).padStart(2, '0')}</Text>
              <Text style={{ flex: cols[1] }}>{l.description}</Text>
              <Text style={{ flex: cols[2] }}>{l.unit}</Text>
              <Text style={[{ flex: cols[3] }, s.right]}>{Number(l.ordered)}</Text>
              <Text style={[{ flex: cols[4] }, s.right]}>{Number(l.delivered)}</Text>
              <Text style={[{ flex: cols[5] }, s.right]}>{outstanding > 0 ? outstanding : '—'}</Text>
            </View>
          )
        })}

        <View style={{ marginTop: 20, borderWidth: 0.5, borderColor: '#D1D5DB', borderRadius: 4, padding: 10 }} wrap={false}>
          <Text style={[s.label, { marginBottom: 4 }]}>Condition on receipt / Remarks</Text>
          <Text style={{ minHeight: 30 }}>{dn.notes ?? ''}</Text>
        </View>

        <SignatureBlocks leftLabel="Dispatched by Terebra" rightLabel="Goods received in good order by" st={st} />

        <DocFooter text="Check goods before signing; report shortage or damage within 24 hours." st={st} />
      </Page>
    </Document>
  )
}

export const renderDeliveryNotePdf = (d: DeliveryNoteDoc) => renderToBuffer(<DeliveryNotePdf d={d} />)
