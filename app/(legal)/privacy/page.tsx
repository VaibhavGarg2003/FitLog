/**
 * Privacy Policy — /privacy
 * ═════════════════════════
 *
 * Written to match what the code actually does. If you change what is
 * collected, where it goes or how long it is kept, change this page (and
 * lib/legal/config.ts, which feeds the two tables) in the same pull request
 * and bump LEGAL_VERSION.
 *
 * Static: nothing here depends on the request, so it is prerendered at build
 * time and works with JavaScript off.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { APP_NAME } from "@/lib/utils/constants";
import {
  AI_PROVIDERS,
  ACCOUNT_RECORD_RETENTION_DAYS,
  BACKUP_RETENTION_DAYS,
  MIN_AGE,
  OPERATOR_COUNTRY,
  OPERATOR_NAME,
  RETENTION_RULES,
  SERVICE_PROVIDERS,
} from "@/lib/legal/config";
import {
  Bullets,
  Callout,
  ContactEmail,
  LegalDocument,
  Section,
} from "@/components/legal/legal-prose";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `What ${APP_NAME} collects, why, who it is shared with, and how to export or delete it.`,
};

export default function PrivacyPage() {
  const aiProviders = AI_PROVIDERS.join(", ");

  return (
    <LegalDocument
      title="Privacy Policy"
      intro={
        <>
          <p>
            {APP_NAME} is a free fitness tracker built and run by one person,{" "}
            {OPERATOR_NAME}, in {OPERATOR_COUNTRY}. This page explains what the app
            collects about you, why, who else handles it, and how you can get a copy
            or delete it.
          </p>
          <p>
            The short version: the app stores what you enter so it can show it back
            to you. There are no ads and no tracking for advertising, and your data
            is never sold.
          </p>
        </>
      }
    >
      <Section id="collect" title="1. What the app collects">
        <p>
          <strong className="text-text-primary">Account.</strong> Your email
          address, and a password if you sign up with one (stored only as a
          scrambled hash that cannot be read back). If you use “Continue with
          Google”, Google tells the app your name, email and profile picture.
        </p>
        <p>
          <strong className="text-text-primary">Profile and body details.</strong>{" "}
          Your name, date of birth (used once to work out your age, which is what
          is saved), sex, height, weight, activity level, goal, diet type, unit
          preference and time zone.
        </p>
        <p>
          <strong className="text-text-primary">What you log.</strong> Workouts and
          sets, meals and foods, weight entries, step counts, goals, workout
          templates, custom foods, and the calorie and macro targets worked out
          from them. Coach reports written for you are saved too.
        </p>
        <p>
          <strong className="text-text-primary">Buddies and chat.</strong> If you
          turn these on: your handle and invite link, who your buddies are, who
          you have blocked, the messages you send and receive, read receipts (if
          enabled), and any report you make about another user.
        </p>
        <p>
          <strong className="text-text-primary">Technical data.</strong> When
          something crashes, an error report with the page, the error, your
          browser type and your IP address. Sign-in and server logs also include
          your IP address. A bot check runs on the sign-up and sign-in forms.
        </p>
        <p>
          Details about your body, weight and eating are health-related. The app
          only has them because you typed them in, and it uses them only to run
          the features described here.
        </p>
      </Section>

      <Section id="use" title="2. Why the app uses it">
        <Bullets>
          <li>
            To run the service you signed up for: keep your logs, work out your
            targets, draw your progress and write your reports.
          </li>
          <li>To let you find buddies, chat with them and share workout plans.</li>
          <li>To keep the service safe: stop bots, limit abuse, and fix bugs.</li>
          <li>To answer you when you write in.</li>
        </Bullets>
        <p>
          The app relies on your consent, which you give when you set up your
          profile, and on the need to provide the service you asked for. You can
          withdraw consent at any time by deleting your account. The app does not
          send marketing email. The only emails are account messages such as the
          sign-up confirmation and password reset.
        </p>
      </Section>

      <Section id="ai" title="3. AI features">
        <p>
          Three features use outside AI services ({aiProviders}). Each one runs
          only when you start it:
        </p>
        <Bullets>
          <li>
            <strong className="text-text-primary">Describing a meal.</strong> The
            text you type is sent to be turned into foods and amounts.
          </li>
          <li>
            <strong className="text-text-primary">Describing a workout.</strong>{" "}
            The text you type is sent to be turned into exercises and sets.
          </li>
          <li>
            <strong className="text-text-primary">Coach reports.</strong> A
            summary of the period is sent: totals and averages, your weight trend,
            top lifts, your goal, diet type and feedback style.
          </li>
        </Bullets>
        <p>
          Your name, email and account ID are not sent with any of these. Anything
          you type into an AI box is sent as written, so please do not put
          personal details in it.
        </p>
        <Callout>
          The app uses these providers’ free tiers. On a free tier a provider may
          keep what is sent, use it to improve its own products, and have it read
          by human reviewers. If you would prefer that, log meals and workouts
          with the search and the manual forms instead. Every feature works
          without AI.
        </Callout>
      </Section>

      <Section id="share" title="4. Who else handles your data">
        <p>
          The app is built on services run by other companies. They handle data
          only to provide their service to the app:
        </p>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm text-left">
            <thead className="bg-surface text-text-primary">
              <tr>
                <th scope="col" className="p-3 font-semibold">Company</th>
                <th scope="col" className="p-3 font-semibold">What for</th>
                <th scope="col" className="p-3 font-semibold">What it sees</th>
                <th scope="col" className="p-3 font-semibold">Where</th>
              </tr>
            </thead>
            <tbody>
              {SERVICE_PROVIDERS.map((provider) => (
                <tr key={provider.name} className="border-t border-border align-top">
                  <th scope="row" className="p-3 font-medium text-text-primary">
                    {provider.name}
                  </th>
                  <td className="p-3">{provider.purpose}</td>
                  <td className="p-3">{provider.data}</td>
                  <td className="p-3">{provider.location}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          <strong className="text-text-primary">Things other people can see.</strong>{" "}
          A workout link you share is public to anyone who has the link, and shows
          the plan and your first name. If you turn on buddies, people who know
          your handle or have your invite link can see your handle, name and
          profile picture. Your buddies can see the messages you send them.
        </p>
        <p>
          Your data may also be disclosed if the law requires it, for example
          under a valid court order. It is never sold or rented to anyone.
        </p>
      </Section>

      <Section id="where" title="5. Where it is stored">
        <p>
          The main database is in Australia. Other services listed above run in
          Singapore, the United States and other countries. By using the app you
          understand that your data is processed outside {OPERATOR_COUNTRY}.
        </p>
      </Section>

      <Section id="retention" title="6. How long it is kept">
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm text-left">
            <thead className="bg-surface text-text-primary">
              <tr>
                <th scope="col" className="p-3 font-semibold">Data</th>
                <th scope="col" className="p-3 font-semibold">Kept for</th>
              </tr>
            </thead>
            <tbody>
              {RETENTION_RULES.map((rule) => (
                <tr key={rule.data} className="border-t border-border align-top">
                  <td className="p-3">{rule.data}</td>
                  <td className="p-3">{rule.kept}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          When you delete your account, your profile and everything you logged are
          removed from the live database straight away. Only your email, name and
          sign-up date are kept, for {ACCOUNT_RECORD_RETENTION_DAYS} days, because
          India’s IT Rules require platforms to keep registration details for
          that long; then they are deleted too. Chats you were part of are
          removed for both people. A report someone made about you, or that you
          made, is kept with the link to your account removed until its own time
          limit, because the law can require such records to be preserved.
          Copies may remain in our encrypted backups for up to{" "}
          {BACKUP_RETENTION_DAYS} days, and in a provider’s logs for a short time,
          before they are overwritten.
        </p>
      </Section>

      <Section id="cookies" title="7. Cookies and browser storage">
        <p>
          The app uses only what it needs to work, so there is no cookie banner:
        </p>
        <Bullets>
          <li>
            <strong className="text-text-primary">Sign-in cookies</strong> that
            keep you logged in. Scripts on the page cannot read them.
          </li>
          <li>
            <strong className="text-text-primary">Storage in your browser</strong>{" "}
            for unfinished drafts, your place in setup, and sets logged while
            offline, until they reach the server.
          </li>
          <li>
            <strong className="text-text-primary">The bot check</strong> on the
            sign-in forms, which may set its own short-lived cookie.
          </li>
        </Bullets>
        <p>There are no advertising or analytics cookies.</p>
      </Section>

      <Section id="rights" title="8. Your choices and rights">
        <Bullets>
          <li>
            <strong className="text-text-primary">Get a copy.</strong> Settings →
            Your data → Download my data gives you everything in one file.
          </li>
          <li>
            <strong className="text-text-primary">Correct it.</strong> Edit or
            delete any entry in the app, and update your profile in Settings.
          </li>
          <li>
            <strong className="text-text-primary">Delete it.</strong> Settings →
            Delete account removes your account and data. If you cannot sign in,
            write to the address below from your account’s email.
          </li>
          <li>
            <strong className="text-text-primary">Withdraw consent.</strong>{" "}
            Deleting your account withdraws it. You can also stop using any single
            feature, such as AI or chat, without deleting anything.
          </li>
          <li>
            <strong className="text-text-primary">Complain.</strong> Write to the
            address below first. You also have the right to complain to your data
            protection authority: in India, the Data Protection Board of India,
            and in the EU or UK, your national regulator.
          </li>
        </Bullets>
        <p>
          Depending on where you live, you may have further rights, such as
          objecting to or restricting some uses, or naming someone to act for you
          if you die or become unable to. Write in and the request will be
          answered within 30 days.
        </p>
      </Section>

      <Section id="security" title="9. Security">
        <p>
          Data is encrypted in transit. The database refuses direct access from
          browsers, each part of the system has only the database permissions it
          needs, and sign-in tokens are kept where page scripts cannot read them.
          No system is perfectly secure, so please use a strong, unique password.
        </p>
        <p>
          If a breach affects your personal data, you will be told by email
          without undue delay, along with what happened and what you should do,
          and the authorities will be notified where the law requires it.
        </p>
      </Section>

      <Section id="age" title="10. Age">
        <p>
          {APP_NAME} is for adults. You must be at least {MIN_AGE} to use it. If
          you believe someone under {MIN_AGE} has an account, write in and it will
          be removed.
        </p>
      </Section>

      <Section id="changes" title="11. Changes to this policy">
        <p>
          If this policy changes in a way that matters, the app will show a notice
          the next time you open it and ask you to agree again. The date at the
          top shows when it last changed.
        </p>
      </Section>

      <Section id="contact" title="12. Contact">
        <p>
          For any privacy question, request or complaint, write to{" "}
          <ContactEmail />. {OPERATOR_NAME} is the person responsible for your
          data and is also the grievance officer. See the{" "}
          <Link href="/terms#complaints" className="text-accent hover:underline">
            Terms
          </Link>{" "}
          for response times.
        </p>
      </Section>
    </LegalDocument>
  );
}
