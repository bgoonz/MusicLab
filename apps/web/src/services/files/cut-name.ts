/**
 * The first `max` characters of a name that goes to a file or a list with a limit. An emoji at the cut goes whole: half
 * of one shows as a broken character, and some disks refuse it.
 */
export const cutName = (name: string, max: number): string =>
  name.slice(0, max).replace(/[\uD800-\uDBFF]$/, "");
