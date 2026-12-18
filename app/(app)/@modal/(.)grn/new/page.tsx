import { RouteModal } from '@/components/route-modal'
import Page from '../../../grn/new/page'

// "New" opened from inside the app: the same page as a popup over the current one.
export default function GrnNewModal(props: PageProps<'/grn/new'>) {
  return <RouteModal size="lg"><Page {...props} /></RouteModal>
}
