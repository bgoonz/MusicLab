import { currentLanguage, LANGUAGE_TAGS, t } from "../i18n";
import { shareImage, usePageMeta } from "../app/page-meta";
import { RichText, Text } from "../app/text/RichText";
import { legalIntro, PRIVACY, TERMS, type LegalDocument } from "./messages";
import styles from "./LegalPages.module.css";
import { PageHeader } from "../ui";
import { legalScene } from "../art/pages";

export { LEGAL_UPDATED } from "./messages";

/** A legal page drawn from its text in messages.ts. */
function Legal({ doc }: { doc: LegalDocument }) {
  usePageMeta(doc.meta.title, doc.meta.description, {
    image: shareImage("/social/home.png"),
  });
  return (
    <main lang="en" className={`page narrow legal ${styles.legal}`}>
      {currentLanguage() !== "en" && (
        <p lang={LANGUAGE_TAGS[currentLanguage()]} data-testid="legal-language">
          {t("This page is in English. The English text is legally binding.")}
        </p>
      )}
      <PageHeader art={legalScene} title={doc.title}>
        <p className="muted small">{legalIntro(doc.updated)}</p>
      </PageHeader>
      {doc.sections.map((section, i) => (
        <section key={section.heading}>
          <h2>
            {i + 1}. {section.heading}
          </h2>
          <RichText blocks={section.body} />
        </section>
      ))}
      <p className="muted small">
        <Text>{doc.footer}</Text>
      </p>
    </main>
  );
}

export const TermsPage = () => <Legal doc={TERMS} />;
export const PrivacyPage = () => <Legal doc={PRIVACY} />;
