import { Image, Text, View } from '@react-pdf/renderer'
import { s } from './styles'
import { logoDataUri } from './logo'

export function Brand({ st, hideCompanyName }: { st: { company_name: string; logo_url?: string | null }; hideCompanyName?: boolean }) {
  const src = st.logo_url || logoDataUri()
  return (
    <View style={s.brandRow}>
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      <Image src={src} style={{ height: 88, maxWidth: 360, objectFit: 'contain' }} />
      {!hideCompanyName && <Text style={s.company}>{st.company_name}</Text>}
    </View>
  )
}
