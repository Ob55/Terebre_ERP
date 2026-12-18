import { RouteModal } from '@/components/route-modal'
import Page from '../../../customers/new/page'

// "New" opened from inside the app: the same page as a popup over the current one.
export default function CustomersNewModal(props: PageProps<'/customers/new'>) {
  return <RouteModal size="lg"><Page {...props} /></RouteModal>
}
