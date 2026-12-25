/** What visitors read for each poster category, by the name an admin gave it. English, for the `t` pipe. */
const CATEGORY_LABELS: Record<string, string> = {
  festival: 'Festivals',
  events: 'Events',
  campaign: 'Campaign',
  congratulations: 'Congratulations',
  birthday: 'Birthday',
  shradhanjali: 'Tributes',
  business: 'Business',
  advertisements: 'Advertisements',
};

/** A category's name for visitors. One that isn't listed above shows its own name. */
export function categoryLabel(name: string): string {
  return CATEGORY_LABELS[name.trim().toLowerCase()] ?? name.trim();
}
