---
name: firestore-rules-review
description: >-
  Red-team checklist for Practice Lab's Firestore security rules (firestore.rules). Use when changing
  or reviewing the rules, or a feature that adds or changes a Firestore write.
---

# Firestore rules review

- Rules: `firestore.rules`. Tests: `apps/web/src/services/firestore-rules.test.ts`, run with
  `npm run test:rules` (the emulator).
- Shipping: the rules go out with the reviewed code that needs them, through
  `node scripts/deploy.mjs rules`, never `firebase deploy`.
- Background: [authentication and authorization](../../../docs/code-architecture/12-authentication-and-authorization.md),
  [data model](../../../docs/code-architecture/07-data-model.md).

Try to break each rule you touch. A long rule isn't a safe one. For every `match` changed or added:

1. **Update bypass.** Create and update often share one rule here (`allow create, update`). Can someone
   create a valid document, then update it into one create would refuse? Look for a changed owner
   (`resource == null || resource.data.ownerId == request.auth.uid`), a flipped status, a grown field.
2. **Where authority comes from.** A field saying who someone is or what they may do (`uid`, `ownerId`,
   `username`, `displayName`, `role`, `status`) is checked against `request.auth`, or against a
   document the writer can't forge (their `publicProfiles` doc for names). It is never trusted from
   `request.resource.data` alone. Admin is `isAdmin()` (the owner's verified email or `admin/config`).
3. **Who, not only which fields.** `keys().hasOnly()` and `diff().affectedKeys()` limit which fields
   change. Beside them there must be an ownership check.
4. **Types and sizes.** Every string `is string` with `size() <=`, every list `size() <=`, maps
   `keys().hasOnly([...])`. A readable document without `hasOnly` lets a writer park anything (up to
   1 MiB) where others will load it.
5. **Parents.** A subcollection write (recaps, comments, likes, signals) checks that its parent exists
   and is open, so nobody fills ids that don't exist.
6. **Reads.** Public `get`/`list` (posts, profiles, shared routines, usernames) expose only what the page
   shows: no emails, no private notes. A `list` filters on the owner.
7. **The app still works.** Every write in `apps/web/src/services/**/*.ts` still passes, and so do the
   former-member hand-over (`ownerId: "former-member"`) and account deletion's clean-up.

Report each finding as `firestore.rules:<line> — [check] severity — fix`, most serious first:

- **critical:** someone else's data, or admin powers.
- **major:** impersonation, or getting around a control.
- **moderate:** inconsistent checks on an important field.
- **minor:** only the writer's own data, or a missing size cap.

Give each fix a rules test that fails before the fix.

Adapted from firebase/agent-skills `firebase-security-rules-auditor` (Google LLC, Apache License 2.0).
Works in any agent that reads Agent Skills.
