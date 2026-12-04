import { useEffect, useState } from "react";
import { usePublicPage } from "./page-meta";

type Page = { title: string; url: string };

export async function sharePage(page: Page, browser = navigator) {
  if (browser.share) {
    try {
      await browser.share(page);
      return "";
    } catch (error) {
      if ((error as Error)?.name === "AbortError") return "";
    }
  }
  try {
    await browser.clipboard.writeText(page.url);
    return "Link copied";
  } catch {
    return "Couldn’t copy link";
  }
}

function ShareButton({ page }: { page: Page }) {
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!message) return;
    const timeout = setTimeout(() => setMessage(""), 2500);
    return () => clearTimeout(timeout);
  }, [message]);
  return (
    <div className="page-share">
      <button type="button" onClick={async () => setMessage(await sharePage(page))}>Share</button>
      <span role="status">{message}</span>
    </div>
  );
}

export function PageShare() {
  const page = usePublicPage();
  return page && <ShareButton key={page.url} page={page} />;
}
