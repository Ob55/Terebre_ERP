import { Image, Text, View } from '@react-pdf/renderer'
import { s } from './styles'

export function Brand({ st }: { st: { company_name: string; logo_url?: string | null } }) {
  return (
    <View style={s.brandRow}>
      {st.logo_url
        // eslint-disable-next-line jsx-a11y/alt-text
        ? <Image src={st.logo_url} style={{ height: 32, maxWidth: 100, objectFit: 'contain' }} />
        : <Text style={s.logo}>T</Text>}
      <Text style={s.company}>{st.company_name}</Text>
    </View>
  )
}
