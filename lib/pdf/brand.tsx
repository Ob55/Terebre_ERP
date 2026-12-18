import { Image, Text, View } from '@react-pdf/renderer'
import { s } from './styles'

// Company logo (Settings → Company) or the plain "T" mark, then the company name.
export function Brand({ st }: { st: { company_name: string; logo_url?: string | null } }) {
  return (
    <View style={s.brandRow}>
      {st.logo_url
        // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt
        ? <Image src={st.logo_url} style={{ height: 28, maxWidth: 90, objectFit: 'contain' }} />
        : <Text style={s.logo}>T</Text>}
      <Text style={s.company}>{st.company_name}</Text>
    </View>
  )
}
