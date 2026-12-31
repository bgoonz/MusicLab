/**
 * The first `max` characters of someone's text, for a request to a model. Half an emoji is dropped, whether this cut
 * or an earlier one split it: a provider can refuse the whole request for it.
 */
export const wholeText = (text: string, max: number): string =>
  text.slice(0, max).replace(/[\uD800-\uDFFF]/gu, "");
