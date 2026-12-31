/**
 * The Formspree form id (formspree.io/f/{id}), set at build time. Empty: no contact or feedback form.
 * On its own because the menu of every page asks for it, and the form itself (ContactForm.tsx) should load with its page.
 */
export const FEEDBACK_FORM: string = import.meta.env.VITE_FORMSPREE_FORM ?? "";
