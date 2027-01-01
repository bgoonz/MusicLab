/** `load`, run once and shared while it is under way or has worked; one that failed is asked for again next time. */
export function loadAgain<T>(load: () => Promise<T>): () => Promise<T> {
  let loading: Promise<T> | null = null;
  return () => {
    if (loading) return loading;
    const mine = load().catch((error: unknown) => {
      if (loading === mine) loading = null;
      throw error;
    });
    return (loading = mine);
  };
}
