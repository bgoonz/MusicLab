/**
 * The bar's Reset. The running tool stops first, without its last save: that would come after the clearing and
 * bring back what was just forgotten. It starts again also when the clearing failed, which is then said.
 */
export async function resetTool({
  stop,
  forget,
  restart,
  failed,
}: {
  stop: () => void;
  forget: () => Promise<unknown>;
  restart: () => void;
  failed: (error: unknown) => void;
}): Promise<void> {
  stop();
  try {
    await forget();
  } catch (error) {
    failed(error);
  } finally {
    restart();
  }
}
