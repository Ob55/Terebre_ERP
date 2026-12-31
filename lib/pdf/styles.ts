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
  page: { paddingHorizontal: 40, paddingTop: 32, paddingBottom: 50, fontSize: 9.5, fontFamily: BODY, color: INK },
  accentBar: { position: 'absolute', top: 0, left: 0, right: 0, height: 4, backgroundColor: GREEN },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 26, height: 26, borderRadius: 5, backgroundColor: GREEN, color: INK, fontFamily: HEADING, fontWeight: 700, fontSize: 15, textAlign: 'center', paddingTop: 5 },
  company: { fontSize: 14, fontFamily: HEADING, fontWeight: 700, color: '#1F2937' },
  muted: { color: MUTED },
  title: { fontSize: 22, fontFamily: HEADING, fontWeight: 700, textAlign: 'right', color: '#1F2937' },
  bold: { fontFamily: BODY, fontWeight: 700 },
  headingBold: { fontFamily: HEADING, fontWeight: 700 },
  row: { flexDirection: 'row' },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { color: MUTED, fontSize: 8, fontFamily: HEADING, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 },
  th: { flexDirection: 'row', backgroundColor: '#1F2937', color: 'white', paddingVertical: 6, paddingHorizontal: 8, fontFamily: HEADING, fontWeight: 700, fontSize: 8.5, borderRadius: 2 },
  tr: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: '#E5E7EB', paddingVertical: 6, paddingHorizontal: 8 },
  trAlt: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: '#E5E7EB', paddingVertical: 6, paddingHorizontal: 8, backgroundColor: '#F9FAFB' },
  right: { textAlign: 'right' },
  payBox: { borderWidth: 1.5, borderColor: GREEN, borderRadius: 6, padding: 12, marginTop: 18, backgroundColor: '#F3FBEF' },
  footer: { position: 'absolute', bottom: 24, left: 40, right: 40, fontSize: 7.5, color: MUTED, textAlign: 'center', borderTopWidth: 0.5, borderTopColor: '#E5E7EB', paddingTop: 8 },
  stamp: { position: 'absolute', top: 300, left: 150, fontSize: 64, color: '#DC2626', opacity: 0.18, transform: 'rotate(-25deg)', fontFamily: HEADING, fontWeight: 700 },
  signatureBlock: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 30, gap: 24 },
  signatureCol: { flex: 1 },
  signatureLine: { borderTopWidth: 0.5, borderTopColor: INK, marginTop: 30, paddingTop: 4 },
  taxLine: { fontSize: 8, color: MUTED, marginTop: 10 },
  divider: { borderBottomWidth: 0.5, borderBottomColor: '#E5E7EB', marginVertical: 12 },
})

export const kes = (n: number | string) =>
  'KES ' + Number(n).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const day = (iso: string | null | undefined) =>
  iso ? new Date(iso.length === 10 ? iso + 'T00:00:00+03:00' : iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' }) : ''
