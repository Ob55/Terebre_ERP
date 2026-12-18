import { RouteModal } from '@/components/route-modal'
import Page from '../../../payments/new/page'

// "New" opened from inside the app: the same page as a popup over the current one.
export default function PaymentsNewModal(props: PageProps<'/payments/new'>) {
  return <RouteModal size="lg"><Page {...props} /></RouteModal>
}
