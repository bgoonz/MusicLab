import { useEffect, useState } from "react";
import { ShareMenu, messageLinks } from "../app/frame/PageShare";
import { Button } from "../ui";

/**
 * Copy the invite link, or send it from here: the same Share menu as every page, with message targets
 * (text message, email, WhatsApp, Telegram, and the device's share sheet: Messages, AirDrop…), so the
 * host never has to leave the lesson to invite someone.
 */
export function CopyLink({ link, title }: { link: string; title: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(false), 2000);
    return () => clearTimeout(timer);
  }, [done]);
  const invite = {
    title,
    url: link,
    text: `Join my live lesson "${title}" on Practice Lab:`,
  };
  return (
    <>
      <Button
        onClick={() =>
          void navigator.clipboard
            .writeText(link)
            .then(() => setDone(true))
            .catch(() => {})
        }
      >
        {done ? "Copied" : "Copy"}
      </Button>
      <ShareMenu
        page={invite}
        targets={messageLinks(invite)}
        panelLabel="Send the lesson link"
        toggleClassName=""
      />
    </>
  );
}
