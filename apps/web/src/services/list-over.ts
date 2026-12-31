/**
 * A list changed here, laid over the list as it is stored now: what was added here is added, what was taken out here
 * goes, and what another tab or device put in or took out meanwhile stays so. `before` is what the change began from.
 */
export function listOver<T>(
  stored: readonly T[],
  before: readonly T[],
  now: readonly T[],
  idOf: (item: T) => unknown = (item) => item,
): T[] {
  const ids = (list: readonly T[]) => new Set(list.map(idOf));
  const [there, was, is] = [ids(stored), ids(before), ids(now)];
  return [
    ...stored.filter((x) => !was.has(idOf(x)) || is.has(idOf(x))),
    ...now.filter((x) => !was.has(idOf(x)) && !there.has(idOf(x))),
  ];
}
