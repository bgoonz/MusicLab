import type { Firestore } from "firebase/firestore";
import { useEffect, useState } from "react";
import { useServices } from "../app/services";

/**
 * Whether the signed-in account is an admin. firestore.rules decides (isAdmin()): only an admin can
 * read admin/config, so a successful read means yes. The answer is remembered per account.
 */
const answers = new Map<string, Promise<boolean>>();

export function checkAdmin(db: Firestore, uid: string): Promise<boolean> {
  let answer = answers.get(uid);
  if (!answer) {
    answer = import("firebase/firestore")
      .then(({ doc, getDoc }) => getDoc(doc(db, "admin", "config")))
      .then(
        () => true,
        () => {
          // Don't remember a "no": access may be granted later (e.g. added as an admin).
          answers.delete(uid);
          return false;
        },
      );
    answers.set(uid, answer);
  }
  return answer;
}

export function useIsAdmin(): boolean | null {
  const { db, user } = useServices();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(
    user.isGuest || !db ? false : null,
  );
  useEffect(() => {
    if (user.isGuest || !db) {
      setIsAdmin(false);
      return;
    }
    let live = true;
    setIsAdmin(null);
    void checkAdmin(db, user.id).then((answer) => live && setIsAdmin(answer));
    return () => {
      live = false;
    };
  }, [db, user.id, user.isGuest]);
  return isAdmin;
}
