import { Document, Page, Text, View, renderToBuffer } from '@react-pdf/renderer'
import type { CustomerStatementDoc } from '@/lib/data/customer-statement'
import { s, kes, day } from './styles'
import { DocHeader, PartyBlock, DetailsBox, DocFooter } from './layout'

function CustomerStatementPdf({ d }: { d: CustomerStatementDoc }) {
  const { customer: c, settings: st } = d
  const cols = [1.2, 1.2, 1.5, 1, 1, 1]

  return (
    <Document title={`Statement - ${c.full_name}`} author={st.company_name ?? 'Terebra'}>
      <Page size="A4" style={s.page}>
        <View style={s.accentBar} fixed />
        <DocHeader st={st as { company_name: string }} title="CUSTOMER STATEMENT" number={c.customer_no} />

        <View style={[s.between, { marginBottom: 18 }]}>
          <PartyBlock
            label="Statement for"
            name={c.full_name}
            lines={[`Customer No. ${c.customer_no}`, c.phone?.replace(/^254/, '0'), c.email, c.location]}
          />
          <DetailsBox items={[
            ['Period', `${day(d.from)} to ${day(d.to)}`],
            ['Customer no.', c.customer_no],
          ]} />
        </View>

        <View style={s.th}>
          {['Date', 'Type', 'Reference', 'Debit', 'Credit', 'Balance'].map((h, k) => (
            <Text key={h} style={[{ flex: cols[k] }, k > 2 ? s.right : {}]}>{h}</Text>
          ))}
        </View>

        {d.lines.map((line, i) => (
          <View key={i} style={s.tr}>
            <Text style={{ flex: cols[0] }}>{day(line.date)}</Text>
            <Text style={{ flex: cols[1] }}>{line.type}</Text>
            <Text style={{ flex: cols[2] }}>{line.ref}</Text>
            <Text style={[{ flex: cols[3] }, s.right]}>{line.debit ? kes(line.debit) : ''}</Text>
            <Text style={[{ flex: cols[4] }, s.right]}>{line.credit ? kes(line.credit) : ''}</Text>
            <Text style={[{ flex: cols[5] }, s.right]}>{kes(line.balance)}</Text>
          </View>
        ))}

        <View style={[s.tr, { borderTopWidth: 2, borderTopColor: '#111714', marginTop: 4 }]}>
          <Text style={[{ flex: 3.9 }, s.headingBold]}>Closing Balance</Text>
          <Text style={{ flex: 1 }} />
          <Text style={{ flex: 1 }} />
          <Text style={[{ flex: 1 }, s.right, s.bold]}>{kes(d.closing_balance)}</Text>
        </View>

        {d.lines.length === 0 && (
          <View style={{ padding: 20, alignItems: 'center' }}>
            <Text style={s.muted}>No transactions in this period.</Text>
          </View>
        )}

        <DocFooter st={st as { company_name: string }} />
      </Page>
    </Document>
  )
}

export async function renderCustomerStatement(doc: CustomerStatementDoc): Promise<Buffer> {
  return renderToBuffer(<CustomerStatementPdf d={doc} />)
}
