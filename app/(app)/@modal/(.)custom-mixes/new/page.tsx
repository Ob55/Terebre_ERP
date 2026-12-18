import { RouteModal } from '@/components/route-modal'
import Page from '../../../custom-mixes/new/page'

// "New" opened from inside the app: the same page as a popup over the current one.
export default function CustomMixesNewModal(props: PageProps<'/custom-mixes/new'>) {
  return <RouteModal size="lg"><Page {...props} /></RouteModal>
}
