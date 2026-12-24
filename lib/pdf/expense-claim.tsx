import { Document, Page, Text, View, renderToBuffer } from '@react-pdf/renderer'
import { s, kes, day } from './styles'
import { DocHeader, DetailsBox, SignatureBlocks, DocFooter } from './layout'

export type ExpenseClaimDoc = {
  expense: { expense_no: string; expense_date: string; amount: number; description: string; status: string }
  staff: { full_name: string; email: string | null }
  category: { name: string } | null
  approver: { full_name: string } | null
  settings: { company_name: string; [k: string]: string | null }
}

function ExpenseClaimPdf({ d }: { d: ExpenseClaimDoc }) {
  const { expense: e, staff, settings } = d
  return (
    <Document title={`Expense Claim ${e.expense_no}`} author={settings.company_name}>
      <Page size="A4" style={s.page}>
        <View style={s.accentBar} fixed />
        <DocHeader st={settings} title="EXPENSE CLAIM" number={e.expense_no} />

        <View style={[s.between, { marginBottom: 18 }]}>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>Claimed by</Text>
            <Text style={s.bold}>{staff.full_name}</Text>
            {staff.email && <Text>{staff.email}</Text>}
          </View>
          <DetailsBox items={[
            ['Claim no.', e.expense_no],
            ['Date', day(e.expense_date)],
            ['Category', d.category?.name ?? 'Uncategorised'],
            ['Status', e.status],
          ]} />
        </View>

        <View style={{ marginBottom: 18 }}>
          <Text style={s.label}>Description</Text>
          <Text>{e.description}</Text>
        </View>

        <View style={[s.tr, { borderTopWidth: 2, borderTopColor: '#111714' }]}>
          <Text style={[{ flex: 1 }, s.headingBold]}>Total Claimed</Text>
          <Text style={[{ flex: 1 }, s.right, s.bold, { fontSize: 14 }]}>{kes(e.amount)}</Text>
        </View>

        {d.approver && (
          <View style={{ marginTop: 18 }}>
            <Text style={s.muted}>Approved by: {d.approver.full_name}</Text>
          </View>
        )}

        <SignatureBlocks leftLabel="For Terebra" rightLabel="Claimant" st={settings} />
        <DocFooter st={settings} />
      </Page>
    </Document>
  )
}

export async function renderExpenseClaim(doc: ExpenseClaimDoc): Promise<Buffer> {
  return renderToBuffer(<ExpenseClaimPdf d={doc} />)
}
