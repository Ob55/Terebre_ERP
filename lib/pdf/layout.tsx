import { Image, Text, View } from '@react-pdf/renderer'
import { s, GREEN } from './styles'

type Settings = {
  company_name: string
  postal_address?: string | null
  physical_address?: string | null
  address?: string | null
  phone?: string | null
  email?: string | null
  website?: string | null
  kra_pin?: string | null
  logo_url?: string | null
  tax_status_line?: string | null
  signature_url?: string | null
  stamp_url?: string | null
}

export function DocHeader({ st, title, number, subtitle }: {
  st: Settings; title: string; number: string; subtitle?: string
}) {
  return (
    <View style={s.header}>
      <View>
        <View style={s.brandRow}>
          {st.logo_url
            // eslint-disable-next-line jsx-a11y/alt-text
            ? <Image src={st.logo_url} style={{ height: 32, maxWidth: 100, objectFit: 'contain' }} />
            : <Text style={s.logo}>T</Text>}
          <Text style={s.company}>{st.company_name}</Text>
        </View>
        <View style={{ marginTop: 6, fontSize: 8 }}>
          <Text style={s.muted}>
            {[st.company_name, st.postal_address ?? st.address, st.physical_address].filter(Boolean).join('  ·  ')}
          </Text>
          <Text style={s.muted}>
            {[st.phone, st.email, st.website, st.kra_pin ? `KRA PIN ${st.kra_pin}` : null].filter(Boolean).join('  ·  ')}
          </Text>
        </View>
      </View>
      <View>
        <Text style={s.title}>{title}</Text>
        <Text style={[s.right, s.headingBold, { fontSize: 12, marginTop: 2 }]}>{number}</Text>
        {subtitle && <Text style={[s.right, s.muted, { marginTop: 2 }]}>{subtitle}</Text>}
      </View>
    </View>
  )
}

export function PartyBlock({ label, name, lines }: {
  label: string; name: string; lines: (string | null | undefined)[]
}) {
  return (
    <View>
      <Text style={s.label}>{label}</Text>
      <Text style={s.bold}>{name}</Text>
      {lines.filter(Boolean).map((l, i) => <Text key={i}>{l}</Text>)}
    </View>
  )
}

export function DetailsBox({ items }: { items: [string, string][] }) {
  return (
    <View style={{ width: 180 }}>
      {items.map(([k, v]) => (
        <View key={k} style={[s.between, { marginBottom: 2 }]}>
          <Text style={s.muted}>{k}</Text>
          <Text style={s.bold}>{v}</Text>
        </View>
      ))}
    </View>
  )
}

export function TaxStatusLine({ st }: { st: Settings }) {
  if (!st.tax_status_line) return null
  return <Text style={s.taxLine}>{st.tax_status_line}</Text>
}

export function SignatureBlocks({ leftLabel, rightLabel, st }: {
  leftLabel: string; rightLabel: string; st: Settings
}) {
  return (
    <View style={s.signatureBlock} wrap={false}>
      <View style={s.signatureCol}>
        <Text style={[s.label, { marginBottom: 0 }]}>{leftLabel}</Text>
        {st.signature_url && (
          // eslint-disable-next-line jsx-a11y/alt-text
          <Image src={st.signature_url} style={{ height: 36, maxWidth: 100, objectFit: 'contain', marginTop: 4 }} />
        )}
        <Text style={{ marginTop: 4, fontSize: 8.5 }}>Elijah Njoroge Kang'ara</Text>
        <Text style={{ fontSize: 8, color: '#6B7280' }}>Managing Director</Text>
        {st.stamp_url && (
          // eslint-disable-next-line jsx-a11y/alt-text
          <Image src={st.stamp_url} style={{ height: 40, maxWidth: 60, objectFit: 'contain', marginTop: 4 }} />
        )}
      </View>
      <View style={s.signatureCol}>
        <Text style={[s.label, { marginBottom: 0 }]}>{rightLabel}</Text>
        <View style={s.signatureLine}>
          <Text style={s.muted}>Name</Text>
        </View>
        <View style={s.signatureLine}>
          <Text style={s.muted}>Signature</Text>
        </View>
        <View style={s.signatureLine}>
          <Text style={s.muted}>Date</Text>
        </View>
      </View>
    </View>
  )
}

export function DocFooter({ text, st }: { text?: string; st: Settings }) {
  return (
    <Text style={s.footer} fixed>
      {text ? text + '  ·  ' : ''}
      {st.website ?? st.company_name}
    </Text>
  )
}

export function PaymentBox({ st, invoiceNo, balance }: {
  st: { paybill_no?: string | null; mpesa_account_no?: string | null; bank_name?: string | null; bank_branch?: string | null; account_name?: string | null; account_number?: string | null; swift_code?: string | null }
  invoiceNo: string; balance: number
}) {
  return (
    <View style={s.payBox} wrap={false}>
      <Text style={[s.headingBold, { fontSize: 11, marginBottom: 4 }]}>How to pay</Text>
      {st.paybill_no && (
        <View style={{ marginBottom: 6 }}>
          <Text style={[s.bold, { marginBottom: 2 }]}>M-Pesa</Text>
          <Text>1. Lipa na M-Pesa {'>'} Pay Bill</Text>
          <Text>2. Business No.: <Text style={s.bold}>{st.paybill_no}</Text></Text>
          <Text>3. Account No.: <Text style={s.bold}>{st.mpesa_account_no ?? invoiceNo}</Text></Text>
          <Text>4. Amount: <Text style={s.bold}>KES {balance.toLocaleString('en-KE', { minimumFractionDigits: 2 })}</Text></Text>
        </View>
      )}
      {st.bank_name && (
        <View>
          <Text style={[s.bold, { marginBottom: 2 }]}>Bank transfer</Text>
          <Text>Bank: {st.bank_name}{st.bank_branch ? `, ${st.bank_branch}` : ''}</Text>
          <Text>Account name: <Text style={s.bold}>{st.account_name}</Text></Text>
          <Text>Account number: <Text style={s.bold}>{st.account_number}</Text></Text>
          {st.swift_code && <Text>SWIFT: {st.swift_code}</Text>}
          <Text>Reference: <Text style={s.bold}>{invoiceNo}</Text></Text>
        </View>
      )}
      {!st.paybill_no && !st.bank_name && (
        <Text>Use <Text style={s.bold}>{invoiceNo}</Text> as your payment reference.</Text>
      )}
    </View>
  )
}
