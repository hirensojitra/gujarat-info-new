/** Poster categories in Gujarati, by the name an admin gave them. */
const CATEGORY_LABELS: Record<string, string> = {
  festival: 'તહેવાર',
  events: 'કાર્યક્રમ',
  campaign: 'પ્રચાર',
  congratulations: 'અભિનંદન',
  birthday: 'જન્મદિવસ',
  shradhanjali: 'શ્રદ્ધાંજલી',
  business: 'વ્યવસાય',
  advertisements: 'જાહેરાત',
};

/** A category's Gujarati name. One that isn't listed above shows its own name. */
export function categoryLabel(name: string): string {
  return CATEGORY_LABELS[name.trim().toLowerCase()] ?? name.trim();
}
