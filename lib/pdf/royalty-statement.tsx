import { Document, Page, Text, View, renderToBuffer } from '@react-pdf/renderer'
import { s, kes } from './styles'
import { DocHeader, DetailsBox, SignatureBlocks, DocFooter } from './layout'

export type RoyaltyStatementDoc = {
  statement: { statement_no: string; period_quarter: number; period_year: number; net_paid_sales: number; royalty_rate: number; royalty_amount: number; status: string }
  formula: { name: string; code: string; licence_holder: string }
  settings: { company_name: string; [k: string]: string | null }
}

const Q_LABELS = ['', 'Q1 (Jan-Mar)', 'Q2 (Apr-Jun)', 'Q3 (Jul-Sep)', 'Q4 (Oct-Dec)']

function RoyaltyStatementPdf({ d }: { d: RoyaltyStatementDoc }) {
  const { statement: st, formula: f, settings } = d

  return (
    <Document title={`Royalty Statement ${st.statement_no}`} author={settings.company_name}>
      <Page size="A4" style={s.page}>
        <View style={s.accentBar} fixed />
        <DocHeader st={settings} title="ROYALTY STATEMENT" number={st.statement_no} />

        <View style={[s.between, { marginBottom: 18 }]}>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>Licence Holder</Text>
            <Text style={s.bold}>{f.licence_holder}</Text>
            <Text>Formula: {f.name} ({f.code})</Text>
          </View>
          <DetailsBox items={[
            ['Statement no.', st.statement_no],
            ['Period', `${Q_LABELS[st.period_quarter]} ${st.period_year}`],
            ['Royalty rate', `${st.royalty_rate}%`],
          ]} />
        </View>

        <View style={s.th}>
          <Text style={{ flex: 2 }}>Description</Text>
          <Text style={[{ flex: 1 }, s.right]}>Amount (Ksh)</Text>
        </View>

        <View style={s.tr}>
          <Text style={{ flex: 2 }}>Net paid sales for the period</Text>
          <Text style={[{ flex: 1 }, s.right]}>{kes(st.net_paid_sales)}</Text>
        </View>
        <View style={s.tr}>
          <Text style={{ flex: 2 }}>Royalty rate</Text>
          <Text style={[{ flex: 1 }, s.right]}>{st.royalty_rate}%</Text>
        </View>
        <View style={[s.tr, { borderTopWidth: 2, borderTopColor: '#111714' }]}>
          <Text style={[{ flex: 2 }, s.headingBold]}>Royalty due</Text>
          <Text style={[{ flex: 1 }, s.right, s.bold, { fontSize: 14 }]}>{kes(st.royalty_amount)}</Text>
        </View>

        <SignatureBlocks leftLabel="For Terebra" rightLabel="Licence holder" st={settings} />
        <DocFooter st={settings} />
      </Page>
    </Document>
  )
}

export async function renderRoyaltyStatement(doc: RoyaltyStatementDoc): Promise<Buffer> {
  return renderToBuffer(<RoyaltyStatementPdf d={doc} />)
}
