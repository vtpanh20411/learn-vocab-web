/** UI text for the deck list in Settings. */
export const tDeckSettings = {
  title: 'Decks',
  intro: 'Choose which decks you follow and how many new words each one teaches per day.',
  loading: 'Loading decks...',
  noDecks: 'No decks for this language yet.',
  start: 'Start',
  newPerDay: 'New words per day',
  save: 'Save',
  saving: 'Saving...',
  pause: 'Pause',
  resume: 'Resume',
  paused: 'Paused: no new words, reviews continue',
  total: (n: number) => `Total: ${n} new word${n === 1 ? '' : 's'} per day`,
  invalidNumber: 'Enter a whole number from 0 to 50.',
};
