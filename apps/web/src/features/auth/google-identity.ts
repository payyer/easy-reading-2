export interface CredentialResponse {
  credential?: string;
  state?: string;
}
export interface GoogleId {
  initialize(options: {
    client_id: string;
    callback: (response: CredentialResponse) => void;
    ux_mode: 'popup';
    auto_select: false;
  }): void;
  renderButton(
    element: HTMLElement,
    options: {
      type: 'standard';
      theme: 'outline';
      size: 'large';
      text: 'continue_with';
      shape: 'rectangular';
      logo_alignment: 'center';
      locale: 'vi';
      width: number;
      state: string;
    },
  ): void;
  disableAutoSelect(): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}
const scriptId = 'google-identity-services';
const scriptUrl = 'https://accounts.google.com/gsi/client?hl=vi';
let loading: Promise<GoogleId> | null = null;
let initialized: { sdk: GoogleId; clientId: string } | null = null;
let listener: {
  state: string;
  callback: (response: CredentialResponse) => void;
} | null = null;
export function loadGoogleIdentity(): Promise<GoogleId> {
  if (window.google?.accounts.id)
    return Promise.resolve(window.google.accounts.id);
  if (loading) return loading;
  loading = new Promise<GoogleId>((resolve, reject) => {
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    const exists = !!script;
    script ??= document.createElement('script');
    const element = script;
    const cleanup = () => {
      element.removeEventListener('load', loaded);
      element.removeEventListener('error', failed);
    };
    const failed = () => {
      cleanup();
      element.remove();
      reject(
        new Error(
          'Chưa mở được đăng nhập Google. Bạn kiểm tra mạng rồi thử lại nhé.',
        ),
      );
    };
    const loaded = () => {
      if (!window.google?.accounts.id) {
        failed();
        return;
      }
      cleanup();
      resolve(window.google.accounts.id);
    };
    element.addEventListener('load', loaded);
    element.addEventListener('error', failed);
    if (!exists) {
      element.id = scriptId;
      element.src = scriptUrl;
      element.async = true;
      element.defer = true;
      document.head.append(element);
    }
  }).finally(() => {
    loading = null;
  });
  return loading;
}
export function attachGoogleButton(
  sdk: GoogleId,
  element: HTMLElement,
  clientId: string,
  callback: (response: CredentialResponse) => void,
) {
  const state = crypto.randomUUID();
  listener = { state, callback };
  if (initialized?.sdk !== sdk || initialized.clientId !== clientId) {
    sdk.initialize({
      client_id: clientId,
      ux_mode: 'popup',
      auto_select: false,
      callback: (response) => {
        if (listener && response.state === listener.state)
          listener.callback(response);
      },
    });
    initialized = { sdk, clientId };
  }
  let width = 0;
  const render = () => {
    const nextWidth = Math.min(
      400,
      Math.max(200, Math.floor(element.clientWidth || 280)),
    );
    if (width === nextWidth) return;
    width = nextWidth;
    element.replaceChildren();
    sdk.renderButton(element, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'rectangular',
      logo_alignment: 'center',
      locale: 'vi',
      width,
      state,
    });
  };
  render();
  // Re-render through Google's public API when the slot changes size. Never
  // style the cross-origin iframe, and never reinitialize the SDK on resize.
  const observer =
    typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(render);
  observer?.observe(element);
  if (!observer) window.addEventListener('resize', render);
  return () => {
    observer?.disconnect();
    window.removeEventListener('resize', render);
    if (listener?.state === state) listener = null;
    element.replaceChildren();
  };
}
export function disableGoogleAutoSelect() {
  try {
    window.google?.accounts.id.disableAutoSelect();
  } catch {
    /* Optional SDK state must not undo a confirmed server logout. */
  }
}
