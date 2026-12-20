import { RouteModal } from '@/components/route-modal'
import Page from '../../../appointments/new/page'

export default function AppointmentsNewModal(props: { params: Promise<Record<string, string>>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <RouteModal size="lg"><Page {...props} /></RouteModal>
}
