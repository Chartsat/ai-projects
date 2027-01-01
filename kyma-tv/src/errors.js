// Σφάλματα με μήνυμα που λέει τι έγινε και τι να κάνεις.
export class SourceError extends Error { constructor(kind, message) { super(message); this.kind = kind; } }
const TEXT = {
  service: 'Η υπηρεσία της εφαρμογής δεν ξεκίνησε στην τηλεόραση. Κλείσε την τηλεόραση από την πρίζα για 10 δευτερόλεπτα και άνοιξε ξανά το Kyma TV.',
  timeout: 'Ο διακομιστής άργησε να απαντήσει. Δοκίμασε ξανά σε λίγο.',
  network: 'Δεν βρέθηκε ο διακομιστής. Έλεγξε τη διεύθυνση και τη σύνδεση της τηλεόρασης στο internet.',
  tls: 'Το πιστοποιητικό ασφαλείας του διακομιστή δεν είναι έγκυρο. Μπορείς να το επιτρέψεις από τις Ρυθμίσεις.',
  'bad-url': 'Η διεύθυνση δεν είναι σωστή.',
};
export function explain(e) { return e instanceof SourceError ? e.message : TEXT[e && e.kind] || TEXT[e && e.message] || 'Κάτι πήγε στραβά: ' + (e && e.message || e); }
