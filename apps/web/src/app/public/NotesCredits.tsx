import { useEffect, useState } from "react";

/**
 * Credits for the models that write Song Studio's notes, in English as the sound credits are: shown once the service
 * uses all three (the Worker's offer, NOTES_PARTS). Dettato's author asked for a credit and a link (Bryan, 31 December
 * 2026); Tsumugi's MIT licence asks for its notice, in /licences.txt.
 */
export function NotesCredits() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let here = true;
    void import("../../sandbox/transcription/hosted-parts")
      .then(async ({ notesAreOffered, notesTakeSix }) => {
        await notesAreOffered();
        if (here) setShown(notesTakeSix());
      })
      .catch(() => undefined);
    return () => {
      here = false;
    };
  }, []);
  if (!shown) return null;
  const link = (href: string, name: string) => (
    <a href={href} target="_blank" rel="noreferrer">
      {name}
    </a>
  );
  return (
    <li data-testid="credit-notes">
      Notes in Song Studio are written by{" "}
      {link("https://github.com/muscriptor/muscriptor", "MuScriptor")} (Kyutai
      and Mirelo), {link("https://github.com/kobimusic/dettato", "Dettato")}{" "}
      (kobimusic) and {link("https://github.com/anime-song/tsumugi", "Tsumugi")}{" "}
      (anime-song).{" "}
      {link("https://practicelabmusic.com/licences.txt", "Their licences")}.
    </li>
  );
}
