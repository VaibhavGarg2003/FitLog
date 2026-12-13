/**
 * Terms of Use — /terms
 * ═════════════════════
 *
 * The agreement between a user and the operator. Three parts matter more
 * than the rest for THIS app:
 *
 *   • "Not medical advice" — the app hands out calorie targets and AI
 *     coaching. That is the most likely source of a real complaint.
 *   • "Buddies and chat" — user-to-user messages make the app an
 *     "intermediary" under India's IT Rules 2021, which require published
 *     rules and a grievance contact with fixed response times.
 *   • "Complaints" — that grievance contact.
 *
 * Static, like /privacy. Change it together with lib/legal/config.ts and
 * bump LEGAL_VERSION when the substance changes.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { APP_NAME } from "@/lib/utils/constants";
import {
  CHAT_MESSAGE_RETENTION_DAYS,
  MIN_AGE,
  OPERATOR_COUNTRY,
  OPERATOR_NAME,
} from "@/lib/legal/config";
import {
  Bullets,
  Callout,
  ContactEmail,
  LegalDocument,
  Section,
} from "@/components/legal/legal-prose";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: `The rules for using ${APP_NAME}, including the health disclaimer and the chat rules.`,
};

export default function TermsPage() {
  return (
    <LegalDocument
      title="Terms of Use"
      intro={
        <>
          <p>
            These terms are the agreement between you and {OPERATOR_NAME} (“I”,
            “me”), the individual in {OPERATOR_COUNTRY} who builds and runs{" "}
            {APP_NAME}. By creating an account or using the app you agree to them
            and to the{" "}
            <Link href="/privacy" className="text-accent hover:underline">
              Privacy Policy
            </Link>
            . If you do not agree, please do not use the app.
          </p>
        </>
      }
    >
      <Section id="eligibility" title="1. Who can use the app">
        <p>
          You must be at least {MIN_AGE} years old. The app is for your own
          personal, non-commercial use.
        </p>
      </Section>

      <Section id="health" title="2. Not medical advice">
        <Callout>
          <p>
            {APP_NAME} is a logging and information tool. It is not a doctor, a
            dietitian or a trainer, and nothing in it is medical advice. Calorie
            and macro targets, progress estimates and coach reports are general
            calculations based on what you enter.
          </p>
          <p className="mt-2">
            Talk to a qualified professional before starting a diet or exercise
            programme, especially if you are pregnant or breastfeeding, have or
            have had an eating disorder, or have a heart condition, diabetes or
            any other medical condition. Stop and get help if you feel unwell
            while exercising. You use the app’s numbers and suggestions at your
            own risk.
          </p>
        </Callout>
      </Section>

      <Section id="ai" title="3. AI features and estimates">
        <Bullets>
          <li>
            AI features can be wrong. They may misread a meal or a workout, or
            write a report that does not fit your situation. Check what they
            produce before you rely on it.
          </li>
          <li>
            Nutrition values for foods, and calories burned by exercise, are
            estimates. Real food and real bodies vary.
          </li>
          <li>
            AI features depend on outside providers and have daily limits. They
            may be slow or unavailable. Every feature also works without AI.
          </li>
        </Bullets>
      </Section>

      <Section id="account" title="4. Your account">
        <Bullets>
          <li>Give accurate information and keep your sign-in details to yourself.</li>
          <li>You are responsible for what happens under your account.</li>
          <li>One person, one account. Do not create accounts by automated means.</li>
        </Bullets>
      </Section>

      <Section id="content" title="5. Your content">
        <p>
          What you log and write stays yours. You give me permission to store,
          process and display it only as needed to run the app for you, including
          showing a workout plan to people you share its link with and delivering
          your messages to your buddies.
        </p>
        <p>
          A shared workout link is public to anyone who has it. Share only what
          you are comfortable with others seeing, and revoke links you no longer
          want in Settings.
        </p>
      </Section>

      <Section id="chat" title="6. Buddies and chat">
        <p>
          Chat is for talking with people you have chosen to connect with. You
          must not use it, or any other part of the app, to send or share anything
          that:
        </p>
        <Bullets>
          <li>belongs to someone else and that you have no right to share;</li>
          <li>
            is obscene, pornographic, sexually exploits or harms children, or
            invades another person’s privacy, including their body;
          </li>
          <li>
            harasses, threatens, bullies or insults people, including on the basis
            of gender, religion, caste, race or ethnicity;
          </li>
          <li>promotes self-harm, eating disorders, violence, or gambling or money laundering;</li>
          <li>
            is false or misleading and meant to deceive or cause harm, or
            pretends to be another person;
          </li>
          <li>infringes a patent, trademark, copyright or other right;</li>
          <li>
            threatens the unity, security or sovereignty of India, friendly
            relations with other countries, or public order, or encourages a crime;
          </li>
          <li>contains malware, spam or advertising;</li>
          <li>breaks any law.</li>
        </Bullets>
        <p>
          You can block or report anyone from the chat screen. I may review
          reported messages, remove content, and suspend or close accounts that
          break these rules. Messages are deleted automatically after{" "}
          {CHAT_MESSAGE_RETENTION_DAYS} days, and chat is not meant for storing
          anything important.
        </p>
      </Section>

      <Section id="use" title="7. Fair use of the service">
        <p>You agree not to:</p>
        <Bullets>
          <li>try to access other people’s data or accounts;</li>
          <li>probe, overload, scrape or attack the service, or get around its limits;</li>
          <li>use the app to build a competing dataset or to resell access.</li>
        </Bullets>
        <p>
          If you find a security problem, please report it privately. See{" "}
          <a href="/.well-known/security.txt" className="text-accent hover:underline">
            security.txt
          </a>
          .
        </p>
      </Section>

      <Section id="service" title="8. A free service, as it is">
        <p>
          {APP_NAME} is free and is run by one person in their spare time. It may
          change, have bugs, go offline, lose features or be shut down. I will try
          to give notice before shutting it down so you can download your data
          (Settings → Your data), but I cannot promise it.
        </p>
        <p>
          The app is provided “as is” and “as available”, without warranties of
          any kind, to the fullest extent the law allows.
        </p>
      </Section>

      <Section id="liability" title="9. Limits on liability">
        <p>
          To the fullest extent the law allows, I am not liable for any indirect
          or consequential loss, for lost data, or for any injury, health outcome
          or decision arising from your use of the app. Nothing in these terms
          limits liability that cannot be limited by law.
        </p>
      </Section>

      <Section id="ending" title="10. Ending your use">
        <p>
          You can stop at any time and delete your account in Settings. I may
          suspend or close an account that breaks these terms or puts the service
          or other users at risk.
        </p>
      </Section>

      <Section id="software" title="11. The software">
        <p>
          The app’s source code is public and released under the MIT licence. That
          licence covers the code only. It does not give anyone rights to other
          users’ data, and the name {APP_NAME} and its logo may not be used in a
          way that suggests a copy is the original.
        </p>
      </Section>

      <Section id="law" title="12. Governing law">
        <p>
          These terms are governed by the laws of {OPERATOR_COUNTRY}, and the
          courts of {OPERATOR_COUNTRY} have jurisdiction over any dispute. If you
          are a consumer living elsewhere, you keep any protections your local law
          gives you that cannot be waived.
        </p>
      </Section>

      <Section id="complaints" title="13. Complaints and grievance officer">
        <p>
          For any complaint, including about content another user sent you or
          about how your data is handled, contact the grievance officer:
        </p>
        <Bullets>
          <li>
            <strong className="text-text-primary">Name:</strong> {OPERATOR_NAME}
          </li>
          <li>
            <strong className="text-text-primary">Email:</strong> <ContactEmail />
          </li>
        </Bullets>
        <p>
          Your complaint will be acknowledged within 24 hours and resolved within
          15 days. Complaints about content that exposes a person’s private body
          or shows them in a sexual act, or that impersonates them, will be acted
          on within 24 hours.
        </p>
      </Section>

      <Section id="changes" title="14. Changes to these terms">
        <p>
          If these terms change in a way that matters, the app will show a notice
          the next time you open it and ask you to agree again. If you do not
          agree with a change, you can delete your account.
        </p>
      </Section>
    </LegalDocument>
  );
}
