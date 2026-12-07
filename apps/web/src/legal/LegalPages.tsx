import { shareImage, usePageMeta } from "../app/page-meta";
import { RichText, Text } from "../app/RichText";
import { LEGAL_INTRO, PRIVACY, TERMS, type LegalDocument } from "./messages";
import styles from "./LegalPages.module.css";

export { LEGAL_UPDATED } from "./messages";

/** A legal page drawn from its text in messages.ts. */
function Legal({ doc }: { doc: LegalDocument }) {
  usePageMeta(doc.meta.title, doc.meta.description, { image: shareImage("/social/home.png") });
  return (
    <main className={`page narrow legal ${styles.legal}`}>
      <h1>{doc.title}</h1>
      <p className="muted small">{LEGAL_INTRO}</p>
      {doc.sections.map((section, i) => (
        <section key={section.heading}>
          <h2>{i + 1}. {section.heading}</h2>
          <RichText blocks={section.body} />
        </section>
      ))}
      <p className="muted small"><Text>{doc.footer}</Text></p>
    </main>
  );
}

export const TermsPage = () => <Legal doc={TERMS} />;
export const PrivacyPage = () => <Legal doc={PRIVACY} />;
