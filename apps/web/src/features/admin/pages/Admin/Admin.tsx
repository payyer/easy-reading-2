import { RequireSession } from '@/features/auth/auth-ui';
import { AdminContent } from './partials/AdminContent';

export default function Admin() {
  return (
    <RequireSession>
      <AdminContent />
    </RequireSession>
  );
}
