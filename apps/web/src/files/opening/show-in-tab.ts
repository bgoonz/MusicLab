import { t } from "../../i18n";

/**
 * Shows a file in a tab of its own. The tab opens in the press itself and gets the file once it is read: a file still
 * in Google Drive takes longer than a browser lets a page wait, and a tab opened after that is blocked without a word.
 */
export async function showInTab(
  read: () => Promise<Blob>,
  type: string,
  open: () => Window | null = () => window.open("", "_blank"),
): Promise<void> {
  const tab = open();
  if (!tab)
    throw new Error(
      t(
        "Your browser blocked the new tab. Allow pop-ups for Practice Lab and try again.",
      ),
    );
  tab.opener = null;
  try {
    const url = URL.createObjectURL(new Blob([await read()], { type }));
    tab.location.replace(url);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    tab.close();
    throw error;
  }
}
