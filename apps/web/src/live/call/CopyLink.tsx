import { CopyButton } from "../../app/interaction/CopyButton";
import { ShareMenu, messageLinks } from "../../app/frame/PageShare";

/**
 * Copy the invite link, or send it from here: the same Share menu as every page, with message targets
 * (text message, email, WhatsApp, Telegram, and the device's share sheet: Messages, AirDrop…), so the
 * host never has to leave the lesson to invite someone.
 */
export function CopyLink({ link, title }: { link: string; title: string }) {
  const invite = {
    title,
    url: link,
    text: `Join my live lesson "${title}" on Practice Lab:`,
  };
  return (
    <>
      <CopyButton text={link} />
      <ShareMenu
        page={invite}
        targets={messageLinks(invite)}
        panelLabel="Send the lesson link"
        toggleClassName=""
      />
    </>
  );
}
