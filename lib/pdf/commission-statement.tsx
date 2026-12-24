import { Document, Page, Text, View, renderToBuffer } from '@react-pdf/renderer'
import { s, kes, day } from './styles'
import { DocHeader, DetailsBox, DocFooter } from './layout'

export type CommissionLine = {
  date: string
  so_no: string
  customer: string
  sale_amount: number
  rate: number
  commission: number
}

export type CommissionStatementDoc = {
  statement: { statement_no: string; period_start: string; period_end: string; total_sales: number; total_commission: number; status: string }
  agent: { full_name: string; agent_code: string; phone: string; territory: string | null }
  lines: CommissionLine[]
  settings: { company_name: string; [k: string]: string | null }
}

const cols = [1, 1, 1.5, 1, 0.6, 1]

function CommissionStatementPdf({ d }: { d: CommissionStatementDoc }) {
  const { statement: st, agent, settings } = d

  return (
    <Document title={`Commission Statement ${st.statement_no}`} author={settings.company_name}>
      <Page size="A4" style={s.page}>
        <View style={s.accentBar} fixed />
        <DocHeader st={settings} title="COMMISSION STATEMENT" number={st.statement_no} />

        <View style={[s.between, { marginBottom: 18 }]}>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>Agent</Text>
            <Text style={s.bold}>{agent.full_name}</Text>
            <Text>Code: {agent.agent_code}</Text>
            <Text>{agent.phone}</Text>
            {agent.territory && <Text>Territory: {agent.territory}</Text>}
          </View>
          <DetailsBox items={[
            ['Statement no.', st.statement_no],
            ['Period', `${day(st.period_start)} to ${day(st.period_end)}`],
            ['Status', st.status],
          ]} />
        </View>

        <View style={s.th}>
          {['Date', 'Order', 'Customer', 'Sale', 'Rate', 'Commission'].map((h, k) => (
            <Text key={h} style={[{ flex: cols[k] }, k > 2 ? s.right : {}]}>{h}</Text>
          ))}
        </View>

        {d.lines.map((line, i) => (
          <View key={i} style={s.tr}>
            <Text style={{ flex: cols[0] }}>{day(line.date)}</Text>
            <Text style={{ flex: cols[1] }}>{line.so_no}</Text>
            <Text style={{ flex: cols[2] }}>{line.customer}</Text>
            <Text style={[{ flex: cols[3] }, s.right]}>{kes(line.sale_amount)}</Text>
            <Text style={[{ flex: cols[4] }, s.right]}>{line.rate}%</Text>
            <Text style={[{ flex: cols[5] }, s.right]}>{kes(line.commission)}</Text>
          </View>
        ))}

        <View style={[s.tr, { borderTopWidth: 2, borderTopColor: '#111714', marginTop: 4 }]}>
          <Text style={[{ flex: 4.1 }, s.headingBold]}>Total</Text>
          <Text style={{ flex: 0.6 }} />
          <Text style={[{ flex: 1 }, s.right, s.bold]}>{kes(st.total_commission)}</Text>
        </View>

        <DocFooter st={settings} />
      </Page>
    </Document>
  )
}

export async function renderCommissionStatement(doc: CommissionStatementDoc): Promise<Buffer> {
  return renderToBuffer(<CommissionStatementPdf d={doc} />)
}
