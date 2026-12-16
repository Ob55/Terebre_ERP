import { StyleSheet } from '@react-pdf/renderer'

export const GREEN = '#94D769'
export const INK = '#0B0B0B'
export const MUTED = '#6B7280'

export const s = StyleSheet.create({
  page: { padding: 40, fontSize: 9.5, fontFamily: 'Helvetica', color: INK },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 26, height: 26, borderRadius: 5, backgroundColor: GREEN, color: INK, fontFamily: 'Helvetica-Bold', fontSize: 15, textAlign: 'center', paddingTop: 5 },
  company: { fontSize: 13, fontFamily: 'Helvetica-Bold' },
  muted: { color: MUTED },
  title: { fontSize: 20, fontFamily: 'Helvetica-Bold', textAlign: 'right' },
  bold: { fontFamily: 'Helvetica-Bold' },
  row: { flexDirection: 'row' },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { color: MUTED, fontSize: 8, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  th: { flexDirection: 'row', backgroundColor: INK, color: 'white', paddingVertical: 5, paddingHorizontal: 6, fontFamily: 'Helvetica-Bold', fontSize: 8.5 },
  tr: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: '#E5E7EB', paddingVertical: 5, paddingHorizontal: 6 },
  right: { textAlign: 'right' },
  payBox: { borderWidth: 1.5, borderColor: GREEN, borderRadius: 6, padding: 10, marginTop: 16, backgroundColor: '#F3FBEF' },
  footer: { position: 'absolute', bottom: 28, left: 40, right: 40, fontSize: 8, color: MUTED, textAlign: 'center' },
  stamp: { position: 'absolute', top: 300, left: 150, fontSize: 64, color: '#DC2626', opacity: 0.18, transform: 'rotate(-25deg)', fontFamily: 'Helvetica-Bold' },
})

export const kes = (n: number | string) =>
  'KES ' + Number(n).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const day = (iso: string | null | undefined) =>
  iso ? new Date(iso.length === 10 ? iso + 'T00:00:00+03:00' : iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' }) : ''
