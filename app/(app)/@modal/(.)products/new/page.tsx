import { RouteModal } from '@/components/route-modal'
import Page from '../../../products/new/page'

// "New" opened from inside the app: the same page as a popup over the current one.
export default function ProductsNewModal() {
  return <RouteModal size="xl"><Page /></RouteModal>
}
