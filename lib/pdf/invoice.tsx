import { Document, Image, Page, Text, View, renderToBuffer } from '@react-pdf/renderer'
import type { InvoiceDoc } from '@/lib/data/invoice'
import { s, kes, day, MUTED, GREEN } from './styles'
import { Brand } from './brand'
import { mpesaLogoDataUri } from './logo'

const STATUS: Record<string, string> = { unpaid: 'Unpaid', part_paid: 'Part paid', paid: 'Paid', overdue: 'Overdue', void: 'Void' }

function InvoicePdf({ d }: { d: InvoiceDoc }) {
  const { invoice: i, customer: c, settings: st } = d
  const cols = [3.4, 0.8, 1.3, 1.1, 1.4]
  return (
    <Document title={`Invoice ${i.invoice_no}`} author={st.company_name}>
      <Page size="A4" style={s.page}>
        <View style={s.accentBar} fixed />
        {i.status === 'void' && <Text style={s.stamp}>VOID</Text>}
        {i.status === 'paid' && <Text style={{ ...s.stamp, color: '#16A34A' }}>PAID</Text>}
        <View style={s.header}>
          <View>
            <Brand st={st} hideCompanyName />
            <View style={{ marginTop: 6 }}>
              {st.address && <Text style={s.muted}>{st.address}</Text>}
              {(st.phone || st.email) && <Text style={s.muted}>{[st.phone, st.email].filter(Boolean).join('  ·  ')}</Text>}
              {st.kra_pin && <Text style={s.muted}>KRA PIN {st.kra_pin}</Text>}
            </View>
          </View>
          <View>
            <Text style={s.title}>INVOICE</Text>
            <Text style={[s.right, s.bold, { fontSize: 12, marginTop: 2 }]}>{i.invoice_no}</Text>
            <Text style={[s.right, s.muted, { marginTop: 2 }]}>{STATUS[i.status] ?? i.status}</Text>
          </View>
        </View>

        <View style={[s.between, { marginBottom: 18 }]}>
          <View>
            <Text style={s.label}>Bill to</Text>
            <Text style={s.bold}>{c.full_name}</Text>
            <Text>Customer No. {c.customer_no}</Text>
            <Text>{c.phone.replace(/^254/, '0')}</Text>
            {c.email && <Text>{c.email}</Text>}
            {c.location && <Text>{c.location}</Text>}
          </View>
          <View style={{ width: 180 }}>
            {[
              ['Invoice date', day(i.invoice_date)],
              ['Due date', day(i.due_date)],
              ...(d.so ? [['Sales order', d.so.so_no]] : []),
            ].map(([k, v]) => (
              <View key={k} style={[s.between, { marginBottom: 2 }]}><Text style={s.muted}>{k}</Text><Text style={s.bold}>{v}</Text></View>
            ))}
          </View>
        </View>

        <View style={s.th}>
          {['Description', 'Qty', 'Unit price', 'Discount', 'Amount'].map((h, k) => (
            <Text key={h} style={[{ flex: cols[k] }, k > 0 ? s.right : {}]}>{h}</Text>
          ))}
        </View>
        {d.lines.map((l) => (
          <View key={l.id} style={s.tr} wrap={false}>
            <Text style={{ flex: cols[0] }}>{l.description}</Text>
            <Text style={[{ flex: cols[1] }, s.right]}>{Number(l.qty)}</Text>
            <Text style={[{ flex: cols[2] }, s.right]}>{kes(l.unit_price)}</Text>
            <Text style={[{ flex: cols[3] }, s.right]}>{Number(l.discount) ? kes(l.discount) : '—'}</Text>
            <Text style={[{ flex: cols[4] }, s.right]}>{kes(l.line_total)}</Text>
          </View>
        ))}

        <View style={{ alignSelf: 'flex-end', width: 220, marginTop: 10 }}>
          {[
            ['Subtotal', kes(i.subtotal)],
            ...(Number(i.discount) ? [['Discount', '- ' + kes(i.discount)]] : []),
            ['Total', kes(i.total)],
            ...(Number(i.amount_paid) ? [['Paid', '- ' + kes(i.amount_paid)]] : []),
            ...(Number(i.credited) ? [['Credit notes', '- ' + kes(i.credited)]] : []),
          ].map(([k, v]) => (
            <View key={k} style={[s.between, { paddingVertical: 2 }]}><Text style={s.muted}>{k}</Text><Text>{v}</Text></View>
          ))}
          <View style={[s.between, { borderTopWidth: 1, borderTopColor: '#111', paddingTop: 4, marginTop: 2 }]}>
            <Text style={s.bold}>Balance due</Text><Text style={[s.bold, { fontSize: 11 }]}>{kes(d.balance)}</Text>
          </View>
        </View>

        {i.status !== 'void' && d.balance > 0 && (
          <View style={s.payBox} wrap={false}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
              {/* eslint-disable-next-line jsx-a11y/alt-text */}
              <Image src={mpesaLogoDataUri()} style={{ height: 22, maxWidth: 90, objectFit: 'contain', marginRight: 8 }} />
              <Text style={[s.bold, { fontSize: 11 }]}>How to pay with M-Pesa</Text>
            </View>
            {st.paybill_no ? (
              <>
                <Text>1. Lipa na M-Pesa {'>'} Pay Bill</Text>
                <Text>2. Business No.: <Text style={s.bold}>{st.paybill_no}</Text></Text>
                <Text>3. Account No.: <Text style={s.bold}>{i.invoice_no}</Text></Text>
                <Text>4. Amount: <Text style={s.bold}>{kes(d.balance)}</Text></Text>
              </>
            ) : (
              <Text>Use <Text style={s.bold}>{i.invoice_no}</Text> as your payment reference.</Text>
            )}
          </View>
        )}
        {i.status === 'void' && i.void_reason && <Text style={{ marginTop: 16 }}>Voided: {i.void_reason}</Text>}

        {/* Terms & Conditions */}
        <View style={{ marginTop: 18 }} wrap={false}>
          <Text style={[s.bold, { fontSize: 9, marginBottom: 4 }]}>Terms &amp; Conditions</Text>
          <Text style={{ fontSize: 7.5, color: MUTED, lineHeight: 1.5 }}>
            1. Payment is due within 7 days of the invoice date unless otherwise agreed in writing.
          </Text>
          <Text style={{ fontSize: 7.5, color: MUTED, lineHeight: 1.5 }}>
            2. All prices are in Kenya Shillings (KES) and inclusive of applicable charges.
          </Text>
          <Text style={{ fontSize: 7.5, color: MUTED, lineHeight: 1.5 }}>
            3. Products are for wellness purposes only and are not a substitute for professional medical advice.
          </Text>
          <Text style={{ fontSize: 7.5, color: MUTED, lineHeight: 1.5 }}>
            4. Returns are accepted within 14 days of delivery for unopened products in original packaging.
          </Text>
          <Text style={{ fontSize: 7.5, color: MUTED, lineHeight: 1.5 }}>
            5. Terebra Botanicals reserves the right to charge interest on overdue amounts at 2% per month.
          </Text>
        </View>

        {/* Footer */}
        <View style={{ position: 'absolute', bottom: 18, left: 40, right: 40, borderTopWidth: 0.5, borderTopColor: '#E5E7EB', paddingTop: 6 }} fixed>
          <Text style={{ fontSize: 8, color: '#1F2937', textAlign: 'center', fontWeight: 700 }}>
            Terebra Botanicals is part of the Terebra Agri Services Group
          </Text>
          <Text style={{ fontSize: 7.5, color: GREEN, textAlign: 'center', fontStyle: 'italic', marginTop: 2 }}>
            Quantum Wellness — from nature to soul
          </Text>
          <Text style={{ fontSize: 7.5, color: MUTED, textAlign: 'center', marginTop: 2 }}>
            For more products and services from Terebra visit www.terebra.africa
          </Text>
        </View>
      </Page>
    </Document>
  )
}

export const renderInvoicePdf = (d: InvoiceDoc) => renderToBuffer(<InvoicePdf d={d} />)
