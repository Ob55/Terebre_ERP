import { RouteModal } from '@/components/route-modal'
import Page from '../../../formulation-requests/new/page'

export default function FormulationRequestsNewModal(props: { params: Promise<Record<string, string>>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <RouteModal size="lg"><Page {...props} /></RouteModal>
}
