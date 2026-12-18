import { RouteModal } from '@/components/route-modal'
import Page from '../../../suppliers/new/page'

// "New" opened from inside the app: the same page as a popup over the current one.
export default function SuppliersNewModal() {
  return <RouteModal size="lg"><Page /></RouteModal>
}
