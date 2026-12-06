import { configureSession } from '@/lib/session';
import { postGoogleLogin, postLogout, postRefresh } from './api';
import { disableGoogleAutoSelect } from './google-identity';

// Nối lib/session với feature auth. lib/ không import feature, nên feature
// tự đăng ký các việc nó cần làm. Import file này một lần khi khởi động
// (main.tsx, và test-setup.ts cho test).
configureSession({
  refresh: postRefresh,
  signInWithGoogle: postGoogleLogin,
  signOut: postLogout,
  onLogout: disableGoogleAutoSelect,
});
