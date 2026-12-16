import { Document, Page, Text, View, renderToBuffer } from '@react-pdf/renderer'
import type { PoDoc } from '@/lib/data/po'
import { s, kes, day } from './styles'

function PoPdf({ d }: { d: PoDoc }) {
  const { po, supplier: sup, settings: st } = d
  const cols = [3.6, 0.8, 1.3, 1.4]
  return (
    <Document title={`Purchase order ${po.po_no}`} author={st.company_name}>
      <Page size="A4" style={s.page}>
        {po.status === 'cancelled' && <Text style={s.stamp}>CANCELLED</Text>}
        {po.status === 'draft' && <Text style={{ ...s.stamp, color: '#6B7280' }}>DRAFT</Text>}
        <View style={s.header}>
          <View>
            <View style={s.brandRow}><Text style={s.logo}>T</Text><Text style={s.company}>{st.company_name}</Text></View>
            <View style={{ marginTop: 6 }}>
              {st.address && <Text style={s.muted}>{st.address}</Text>}
              {(st.phone || st.email) && <Text style={s.muted}>{[st.phone, st.email].filter(Boolean).join('  ·  ')}</Text>}
              {st.kra_pin && <Text style={s.muted}>KRA PIN {st.kra_pin}</Text>}
            </View>
          </View>
          <View>
            <Text style={s.title}>PURCHASE ORDER</Text>
            <Text style={[s.right, s.bold, { fontSize: 12, marginTop: 2 }]}>{po.po_no}</Text>
          </View>
        </View>

        <View style={[s.between, { marginBottom: 18 }]}>
          <View>
            <Text style={s.label}>Supplier</Text>
            <Text style={s.bold}>{sup.name}</Text>
            {sup.contact_person && <Text>{sup.contact_person}</Text>}
            {sup.phone && <Text>{sup.phone.replace(/^254/, '0')}</Text>}
            {sup.email && <Text>{sup.email}</Text>}
            {sup.address && <Text>{sup.address}</Text>}
          </View>
          <View style={{ width: 180 }}>
            {[['PO date', day(po.txn_date)], ['Required by', po.required_date ? day(po.required_date) : 'As agreed']].map(([k, v]) => (
              <View key={k} style={[s.between, { marginBottom: 2 }]}><Text style={s.muted}>{k}</Text><Text style={s.bold}>{v}</Text></View>
            ))}
          </View>
        </View>

        <View style={s.th}>
          {['Item', 'Qty', 'Unit cost', 'Amount'].map((h, k) => <Text key={h} style={[{ flex: cols[k] }, k > 0 ? s.right : {}]}>{h}</Text>)}
        </View>
        {d.lines.map((l) => (
          <View key={l.id} style={s.tr} wrap={false}>
            <View style={{ flex: cols[0] }}>
              <Text>{l.description}</Text>
              {l.recipe_text && <Text style={[s.muted, { fontSize: 8, marginTop: 2 }]}>Formulation: {l.recipe_text}</Text>}
            </View>
            <Text style={[{ flex: cols[1] }, s.right]}>{Number(l.qty)}</Text>
            <Text style={[{ flex: cols[2] }, s.right]}>{kes(l.unit_cost)}</Text>
            <Text style={[{ flex: cols[3] }, s.right]}>{kes(l.line_total)}</Text>
          </View>
        ))}
        <View style={{ alignSelf: 'flex-end', width: 220, marginTop: 10 }}>
          <View style={[s.between, { borderTopWidth: 1, borderTopColor: '#111', paddingTop: 4 }]}>
            <Text style={s.bold}>Total</Text><Text style={[s.bold, { fontSize: 11 }]}>{kes(po.total)}</Text>
          </View>
        </View>
        {po.notes && <View style={{ marginTop: 16 }}><Text style={s.label}>Notes</Text><Text>{po.notes}</Text></View>}
        <Text style={{ marginTop: 20, color: '#6B7280' }}>
          Please quote {po.po_no} on your delivery note and invoice. Accept or reject this order in the Terebra supplier portal.
        </Text>
        <Text style={s.footer} fixed>{st.company_name}</Text>
      </Page>
    </Document>
  )
}

export const renderPoPdf = (d: PoDoc) => renderToBuffer(<PoPdf d={d} />)
