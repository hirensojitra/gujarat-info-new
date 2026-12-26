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

/** What a category's own page says about itself, by its label above. English, for `t()`. */
const CATEGORY_PAGES: Record<string, { heading: string; description: string }> = {
  Festivals: {
    heading: 'Festival posters',
    description: 'Posters for festivals and special days, such as Holi, Ram Navami, Hanuman Jayanti and New Year. Add a name and photo and download.',
  },
  Events: {
    heading: 'Event and invitation posters',
    description: 'Posters to invite people to events, rallies and celebrations. Add a name and photo and download.',
  },
  Campaign: {
    heading: 'Campaign and election posters',
    description: 'Posters for election campaigns and public campaigns. Add a name and photo and download.',
  },
  Congratulations: {
    heading: 'Congratulations posters',
    description: 'Posters to congratulate winners and newly appointed people. Add a name and photo and download.',
  },
  Birthday: {
    heading: 'Birthday posters',
    description: 'Posters to wish someone a happy birthday. Add a name and photo and download.',
  },
  Tributes: {
    heading: 'Tribute posters',
    description: 'Shraddhanjali and besna posters. Add the name, photo and date and download.',
  },
};

/** For a label without a text of its own, `heading` holds {name}. */
export function categoryPage(label: string): { heading: string; description: string } {
  return (
    CATEGORY_PAGES[label] ?? {
      heading: 'Posters: {name}',
      description: 'Choose a poster, add a name and photo and download it.',
    }
  );
}
