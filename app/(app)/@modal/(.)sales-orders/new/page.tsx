import { RouteModal } from '@/components/route-modal'
import Page from '../../../sales-orders/new/page'

// "New" opened from inside the app: the same page as a popup over the current one.
export default function SalesOrdersNewModal(props: PageProps<'/sales-orders/new'>) {
  return <RouteModal size="xl"><Page {...props} /></RouteModal>
}
