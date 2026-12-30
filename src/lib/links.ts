export function dictionaryLink(template: string | null, term: string): string | null {
  if (!template) return null;
  return template.replaceAll('{term}', encodeURIComponent(term));
}
