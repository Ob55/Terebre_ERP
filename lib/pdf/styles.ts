import { Font, StyleSheet } from '@react-pdf/renderer'

// Never split words with hyphens.
Font.registerHyphenationCallback((word) => [word])

export const GREEN = '#94D769'
export const INK = '#0B0B0B'
export const MUTED = '#6B7280'

// Built-in PDF font: needs no download. (Century Gothic / Calibri files were never added,
// and fetching them from the site broke every PDF with "Unknown font format".)
const BODY = 'Helvetica'
const HEADING = 'Helvetica'

export const s = StyleSheet.create({
  page: { padding: 40, fontSize: 9.5, fontFamily: BODY, color: INK },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 26, height: 26, borderRadius: 5, backgroundColor: GREEN, color: INK, fontFamily: HEADING, fontWeight: 700, fontSize: 15, textAlign: 'center', paddingTop: 5 },
  company: { fontSize: 13, fontFamily: HEADING, fontWeight: 700 },
  muted: { color: MUTED },
  title: { fontSize: 20, fontFamily: HEADING, fontWeight: 700, textAlign: 'right' },
  bold: { fontFamily: BODY, fontWeight: 700 },
  headingBold: { fontFamily: HEADING, fontWeight: 700 },
  row: { flexDirection: 'row' },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { color: MUTED, fontSize: 8, fontFamily: HEADING, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  th: { flexDirection: 'row', backgroundColor: INK, color: 'white', paddingVertical: 5, paddingHorizontal: 6, fontFamily: HEADING, fontWeight: 700, fontSize: 8.5 },
  tr: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: '#E5E7EB', paddingVertical: 5, paddingHorizontal: 6 },
  right: { textAlign: 'right' },
  payBox: { borderWidth: 1.5, borderColor: GREEN, borderRadius: 6, padding: 10, marginTop: 16, backgroundColor: '#F3FBEF' },
  footer: { position: 'absolute', bottom: 28, left: 40, right: 40, fontSize: 8, color: MUTED, textAlign: 'center' },
  stamp: { position: 'absolute', top: 300, left: 150, fontSize: 64, color: '#DC2626', opacity: 0.18, transform: 'rotate(-25deg)', fontFamily: HEADING, fontWeight: 700 },
  signatureBlock: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 30, gap: 24 },
  signatureCol: { flex: 1 },
  signatureLine: { borderTopWidth: 0.5, borderTopColor: INK, marginTop: 30, paddingTop: 4 },
  taxLine: { fontSize: 8, color: MUTED, marginTop: 10 },
})

export const kes = (n: number | string) =>
  'KES ' + Number(n).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const day = (iso: string | null | undefined) =>
  iso ? new Date(iso.length === 10 ? iso + 'T00:00:00+03:00' : iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' }) : ''
