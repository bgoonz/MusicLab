import type { ReactNode } from "react";
import { Link } from "react-router";
import { usePageMeta } from "../app/page-meta";

/** Last changed date shown on both pages. Update it when the text changes. */
export const LEGAL_UPDATED = "2 December 2026";

function Legal({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="page narrow legal">
      <h1>{title}</h1>
      <p className="muted small">Last updated {LEGAL_UPDATED}. Plain-language summary: this is a music practice app. Your work stays yours, and we keep only what the app needs to work.</p>
      {children}
    </main>
  );
}

export function TermsPage() {
  usePageMeta("Terms of use | Practice Lab", "The terms for using Practice Lab, the free music practice app: your tools, lessons and routines, sharing in the community, and AI-built tools.");
  return (
    <Legal title="Terms of use">
      <section>
        <h2>1. About Practice Lab</h2>
        <p>
          Practice Lab is a web app for music practice. You can build small practice tools (with AI or by hand), keep
          lesson notes and practice routines, track your practice on a calendar, and optionally share tools with other
          people in the Community. By using the app you agree to these terms. If you don't agree, please don't use it.
        </p>
        <p>Practice Lab is still being developed. Features may change, and parts of the service may be unavailable from time to time.</p>
      </section>

      <section>
        <h2>2. Accounts</h2>
        <p>
          You can use Practice Lab without an account; your data then stays in your browser. Signing in with Google
          saves your data to your account so it follows you across devices. You are responsible for keeping your Google
          account secure. You can delete your account and all its data at any time in Settings.
        </p>
      </section>

      <section>
        <h2>3. Your content</h2>
        <p>
          The tools, lessons, notes, routines and other content you create belong to you. We need permission to store
          and show it to you, so you give us a licence to host, process and display it for the purpose of running the
          service. If you publish a tool to the Community, you also allow other people to open, use, copy and review
          it.
        </p>
        <p>Only add content you have the right to use. Lesson transcripts and notes may be private to you and your teacher; check before you share them.</p>
      </section>

      <section>
        <h2>4. AI features</h2>
        <p>
          Practice Lab uses AI models (through OpenRouter) to write tools, clean up lessons and plan practice. AI output
          can be wrong, incomplete or unsafe to rely on. Check tools and plans before relying on them, and don't use them
          for anything where a mistake could cause harm. Practice Lab is not a substitute for a qualified teacher.
        </p>
        <p>
          If you use your own OpenRouter key, you are responsible for that account and for any charges it makes. If
          the server runs with a shared key, use it reasonably; we may limit or switch off generation to keep the
          service running.
        </p>
        <p>
          <strong>Credits.</strong> Where you can buy credits, they pay for AI requests after your free allowance, and for the
          live-lesson relay. If you have added your own OpenRouter key, it is used first and credits aren't. Each request uses
          credits according to the model and how much work it does, and a failed request uses none. Sales tax is added at
          checkout where it applies. Credits don't expire.
        </p>
        <p>
          <strong>Refunds and cancellations.</strong> You can refund your unused credits at any time from Settings › Plan &amp;
          billing. The refund is made straight away, without needing anyone's approval, to the card that paid, including the
          sales tax paid on those credits; banks usually show it within 5–10 business days. Credits you have used, and credits
          we added for you at no charge, aren't refundable. Unused credits are refunded automatically when you delete your
          account. Where memberships are offered, you can cancel one at any time and won't be charged again; the period you
          have already paid for isn't refunded, and the membership keeps working until that period ends.
        </p>
        <p>
          When you publish a tool to the Community, a low-cost AI model checks its title, description and text first. It may stop
          a tool from being published or ask an admin to look at it. (With No AI on, this check is skipped.)
        </p>
      </section>

      <section>
        <h2>5. Tools and the sandbox</h2>
        <p>
          Tools run in a restricted sandbox that cannot reach the network, your account or the rest of the app. That
          reduces risk but does not make every tool safe or correct. Only open or import tools you trust, and be
          especially careful with tool files shared by others.
        </p>
      </section>

      <section>
        <h2>6. The Community</h2>
        <p>When you publish a tool or leave a rating or review, you agree that:</p>
        <ul>
          <li>the content is yours to share, and doesn't infringe anyone's rights;</li>
          <li>it isn't illegal, hateful, harassing, sexually explicit, or designed to harm people or devices (for example, malware or code that tries to get around the sandbox);</li>
          <li>ratings and reviews are honest, and you don't rate your own tools.</li>
        </ul>
        <p>
          We may remove content or restrict accounts that break these rules. Anyone can report a published tool, and we
          look at reports. Published tools and reviews are public; your first name is shown beside them.
        </p>
      </section>

      <section>
        <h2>7. Acceptable use</h2>
        <p>Please don't:</p>
        <ul>
          <li>try to break, overload or probe the service, the sandbox or other people's accounts;</li>
          <li>scrape the site or use automated tools to collect data from it, beyond what a normal browser does;</li>
          <li>use the AI features to produce content that is illegal or that targets a private person;</li>
          <li>interfere with other people's use of the Community.</li>
        </ul>
      </section>

      <section>
        <h2>8. Ending your use</h2>
        <p>
          You can stop using Practice Lab at any time, and delete your account in Settings. We may suspend or end
          access for people who break these terms or put the service at risk.
        </p>
      </section>

      <section>
        <h2>9. No warranty and limits of liability</h2>
        <p>
          Practice Lab is provided "as is" and "as available", without warranties of any kind, to the extent the law
          allows. We are not liable for lost practice data, lost progress, or any indirect or consequential loss arising
          from your use of the service. Please keep your own backups; use Settings → Your data to export everything.
        </p>
      </section>

      <section>
        <h2>10. Changes</h2>
        <p>We may update these terms. The date at the top shows when they last changed. If a change is significant, we will say so in the app. Continuing to use Practice Lab after a change means you accept it.</p>
      </section>

      <section>
        <h2>11. Contact</h2>
        <p>
          Questions about these terms, or reports of content you think breaks them, can be sent through the{" "}
          <Link to="/feedback">feedback form</Link>.
        </p>
      </section>

      <p className="muted small"><Link to="/privacy">Read the privacy policy</Link></p>
    </Legal>
  );
}

export function PrivacyPage() {
  usePageMeta("Privacy policy | Practice Lab", "What Practice Lab stores, where it lives and who can see it, with or without an account. No ads and no selling of data.");
  return (
    <Legal title="Privacy policy">
      <section>
        <h2>1. What Practice Lab stores</h2>
        <p>Where your data lives depends on whether you sign in.</p>
        <ul>
          <li>
            <strong>Without an account (guest):</strong> tools, lessons, routines, practice sessions, calendar, planner
            chats and settings are stored only in your browser (IndexedDB and local storage). They are not sent to us.
            Clearing your browser's site data deletes them.
          </li>
          <li>
            <strong>With a Google account:</strong> your data is saved to our cloud database (Google Firestore), under
            your account. That includes your tools and their versions, lessons and their transcripts or notes, routines,
            practice sessions and results, your calendar and planner conversations, and your settings (instrument, the
            "about me" note, and your chosen AI model).
          </li>
          <li>
            <strong>Your profile:</strong> Google gives us your name and photo. The app keeps a small profile record
            (your account id, your name and a few timestamps: when you first joined, were last active, and last
            practiced). It doesn't keep a separate copy of your email address; Google Firebase Authentication holds the
            sign-in details it needs.
          </li>
          <li>
            <strong>Community:</strong> if you publish a tool, its code, title and description, and your first name are
            public. Ratings and reviews are public too.
          </li>
          <li>
            <strong>Feedback:</strong> if you use the feedback form, your message and any email address you type are sent
            to our form service (Formspree) so we can reply. Messages from the Send feedback page (not your email) are also
            posted as public issues on Practice Lab's GitHub repository so requests can be tracked.
          </li>
          <li>
            <strong>Usage counts:</strong> the live site records anonymous daily totals, such as how many visits came from
            search, how many tools were opened, and how many practice sessions were finished. These counts have no
            account ids, email addresses or text.
          </li>
          <li>
            <strong>Google Analytics:</strong> the live web app uses Google Analytics for site measurement.
            It collects usage data such as pages viewed, referral information, and browser and device information.
          </li>
        </ul>
      </section>

      <section>
        <h2>2. AI requests</h2>
        <p>
          When you ask the AI to build a tool, clean up a lesson, or plan your practice, the text it needs is sent to
          OpenRouter, which passes it on to the model provider you chose. That can include your prompt, lesson text,
          the code of a tool, and a summary of your routines, sessions and calendar.
        </p>
        <ul>
          <li>If you add your own OpenRouter key, your browser sends requests straight to OpenRouter. The key is encrypted in your browser and is sent only to OpenRouter.</li>
          <li>If the server has a shared key, requests pass through the Practice Lab server, which forwards them to OpenRouter.</li>
        </ul>
        <p>How OpenRouter and the model providers keep or use data is governed by their own policies. Please check them before sending anything sensitive.</p>
      </section>

      <section>
        <h2>3. How we use it</h2>
        <p>We use your data to run the app: to sync it across your devices, to show you your practice, to answer your feedback, to keep the service secure, and to understand usage in aggregate. We don't sell your data, and we don't show advertising.</p>
      </section>

      <section>
        <h2>4. Who else sees it</h2>
        <p>Some services process data for us, only to run Practice Lab:</p>
        <ul>
          <li><strong>Google:</strong> sign-in, the database, hosting, site analytics, and reCAPTCHA (Firebase App Check), which checks that purchases and AI requests come from the app in a real browser.</li>
          <li><strong>Stripe:</strong> payments for credit packs. Stripe collects your card details and billing address directly; we never see your card number.</li>
          <li><strong>Cloudflare:</strong> runs the server that handles free AI, credits and payments.</li>
          <li><strong>OpenRouter</strong> and the AI model providers it routes to: AI requests, as described above.</li>
          <li><strong>Formspree:</strong> feedback messages.</li>
          <li><strong>GitHub:</strong> feedback messages, without your email, as public issues.</li>
        </ul>
        <p>
          The person who runs Practice Lab can open account data in the database. This is used for operating the service
          (for example, the admin dashboard shows counts and lets the operator look at accounts). It is limited to people
          listed as admins, and we don't use it for anything else. We may also share information if the law requires it.
        </p>
      </section>

      <section>
        <h2>5. How long we keep it</h2>
        <p>
          We keep your account data while your account exists. Deleting your account in Settings deletes your account
          and everything in it, including anything you published or reviewed. Copies may remain for a short time in
          provider backups, and anonymous usage counts are kept.
        </p>
        <p>
          Live lessons and their transcripts are deleted after 30 days. Save a transcript to Lessons to keep it. Recordings
          you make are saved only on your own device.
        </p>
      </section>

      <section>
        <h2>6. Your choices</h2>
        <ul>
          <li><strong>Export:</strong> Settings → Your data downloads everything as one JSON file.</li>
          <li><strong>Delete:</strong> remove tools, lessons or routines in bulk, clear guest data, or delete your account.</li>
          <li><strong>Access and correction:</strong> the app shows and lets you edit your data. For anything else, contact us through the feedback form.</li>
          <li><strong>Local-only use:</strong> you can skip signing in and keep everything on your device.</li>
        </ul>
        <p>Depending on where you live, you may have further rights under local privacy law, such as asking for a copy of your data or for it to be deleted. Contact us to use them.</p>
      </section>

      <section>
        <h2>7. Cookies and browser storage</h2>
        <p>
          The app uses browser storage for your sign-in state, theme, settings and guest data.
          Google Analytics may set cookies to measure site usage. Google sign-in, reCAPTCHA and Stripe Checkout may set cookies of their own.
        </p>
      </section>

      <section>
        <h2>8. Security</h2>
        <p>
          Data is sent over encrypted connections. Each account can only read and write its own data, enforced by
          database rules. Tools run in a sandbox that cannot reach your account. No system is perfectly secure, so please
          use a strong Google account password and keep your browser up to date.
        </p>
      </section>

      <section>
        <h2>9. Where data is processed</h2>
        <p>Google and OpenRouter may process data in countries other than your own. Their own terms describe how they protect it.</p>
      </section>

      <section>
        <h2>10. Children</h2>
        <p>Practice Lab isn't aimed at children under 13. If you think a child has given us personal information, contact us and we will delete it.</p>
      </section>

      <section>
        <h2>11. Changes</h2>
        <p>We may update this policy. The date at the top shows when it last changed, and significant changes will be announced in the app.</p>
      </section>

      <section>
        <h2>12. Contact</h2>
        <p>
          For privacy questions or requests, use the <Link to="/feedback">feedback form</Link>.
        </p>
      </section>

      <p className="muted small"><Link to="/terms">Read the terms of use</Link></p>
    </Legal>
  );
}
