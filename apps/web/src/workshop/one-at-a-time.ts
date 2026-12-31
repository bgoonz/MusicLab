/** Runs one piece of work at a time: asked again while it is on its way, it answers with the one going. */
export function oneAtATime<T>() {
  let going: Promise<T> | null = null;
  return (work: () => Promise<T>): Promise<T> => {
    going ??= work().finally(() => (going = null));
    return going;
  };
}
