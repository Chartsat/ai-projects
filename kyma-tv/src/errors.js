// Σφάλματα με μήνυμα που λέει τι έγινε και τι να κάνεις.
import { tx, txk } from './i18n.js';
export class SourceError extends Error { constructor(kind, message) { super(message); this.kind = kind; } }
const TEXT = {
  service: txk('The app’s background service did not start. Unplug the TV for 10 seconds, then open Kyma TV again.'),
  timeout: txk('The server took too long to reply. Try again in a little while.'),
  network: txk('The server was not found. Check the address and the TV’s internet connection.'),
  tls: txk('The server’s security certificate is not valid. You can allow it in Settings.'),
  'bad-url': txk('The address is not valid.'),
};
export function explain(e) { if (e instanceof SourceError) return e.message; const m = TEXT[e && e.kind] || TEXT[e && e.message]; return m ? tx(m) : tx('Something went wrong: {error}', { error: (e && e.message) || e }); }
