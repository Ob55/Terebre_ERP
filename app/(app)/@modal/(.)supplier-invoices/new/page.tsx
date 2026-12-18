import { RouteModal } from '@/components/route-modal'
import Page from '../../../supplier-invoices/new/page'

// "New" opened from inside the app: the same page as a popup over the current one.
export default function SupplierInvoicesNewModal(props: PageProps<'/supplier-invoices/new'>) {
  return <RouteModal size="lg"><Page {...props} /></RouteModal>
}
