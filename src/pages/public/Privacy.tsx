import { Link } from 'react-router-dom';
import { CONTACT_EMAIL } from '@/lib/contact';

export default function Privacy() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl font-semibold text-gray-900 dark:text-white">Privacy Policy</h1>
      <p className="mt-1 text-sm text-gray-500">Last updated: 26 December 2026</p>
      <div className="mt-6 space-y-6 text-sm leading-6 text-gray-700 dark:text-gray-300 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-gray-900 dark:[&_h2]:text-white [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        <section>
          <p>KaushalSetu helps people in and around Moodbidri, Karnataka find jobs, skill courses and government schemes. This page explains what personal information we keep, why, who can see it, and how you can remove it. We keep it short and plain on purpose.</p>
        </section>
        <section>
          <h2>What we collect</h2>
          <ul>
            <li><b>Account:</b> your name, email address, and a password (kept only as a salted hash by our sign-in service; we never see the password). If you use Google sign-in, Google gives us your name and email.</li>
            <li><b>Profile (job seekers):</b> phone number, town and district, age, education, languages, skills, interests, experience, certificates you add, and the resume PDF you choose to upload.</li>
            <li><b>Employers:</b> company name, address, contact details, GST number and webhook address (the last two are visible only to you and the site admins).</li>
            <li><b>Activity:</b> jobs you save, jobs you apply to, courses you join, learning progress, and notifications sent to you.</li>
            <li><b>Forms:</b> messages you send through the contact form (stored and emailed to the site administrator using the Resend email service), and jobs shared through the "share a job" form, including the contact name, phone and email the employer typed.</li>
            <li><b>Technical:</b> a short record of site errors (page address, browser type, error text) with no name or email. Your browser stores a sign-in token and your language and theme choice on your own device.</li>
          </ul>
        </section>
        <section>
          <h2>Why we use it</h2>
          <ul>
            <li>To run your account and show jobs, courses and schemes that fit you, including the match score on each job.</li>
            <li>To let employers you apply to see your application.</li>
            <li>To check job and employer submissions before they go live, and to answer messages.</li>
            <li>To keep the site safe: limiting spam and misuse, and fixing errors.</li>
          </ul>
          <p className="mt-2">We do not sell your information and we do not show advertising.</p>
        </section>
        <section>
          <h2>Who can see it</h2>
          <ul>
            <li><b>You</b>, always.</li>
            <li><b>Employers</b> see your profile details and resume only for jobs you applied to, and only the employer that owns that job. Your resume and certificate files are private and are not public links.</li>
            <li><b>Site admins</b> can see accounts and messages to run and protect the service.</li>
            <li><b>Our service providers:</b> Supabase hosts our database, sign-in and file storage (region: India, Mumbai). Google provides Google sign-in if you choose it.</li>
            <li><b>AI analysis (only if switched on for the site):</b> when you ask for an AI analysis, your education, skills, interests, experience, certificate names, town and age are sent to an AI provider (Anthropic) to write the analysis. Your name, phone number and email are not sent. Your resume is sent only if you press the button that says to analyse it with your resume, and only for that request. A free AI service may use what is sent to improve its products.</li>
          </ul>
        </section>
        <section>
          <h2>Jobs from other websites</h2>
          <p>Some listings come from Occupee, a partner jobs website. Those listings link to Occupee to apply. When you leave KaushalSetu to apply there, Occupee's own privacy policy applies. We do not send them your KaushalSetu profile.</p>
        </section>
        <section>
          <h2>How long we keep it</h2>
          <p>We keep your information while your account exists. When you delete your account, your profile, applications, saved jobs, course records, notifications, resume and certificate files are deleted. Error records that contain no personal details, and backups held by our provider for a limited time, may remain for a short while.</p>
        </section>
        <section>
          <h2>Your choices</h2>
          <ul>
            <li><b>See and download your data:</b> Settings, then "Download my data".</li>
            <li><b>Correct it:</b> edit your profile any time.</li>
            <li><b>Delete it:</b> Settings, then "Delete my account". This cannot be undone.</li>
            <li><b>Questions or complaints:</b> {CONTACT_EMAIL ? <>write to <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></> : <>use the <Link className="underline" to="/about#contact">contact form</Link></>}.</li>
          </ul>
        </section>
        <section>
          <h2>Children</h2>
          <p>KaushalSetu is for people who are old enough to work or train. If you are under 18, please use it with a parent or guardian's knowledge.</p>
        </section>
        <section>
          <h2>Changes</h2>
          <p>If we change this page in a way that matters, we will update the date above and, where we can, tell signed-in users.</p>
        </section>
        <p className="text-xs text-gray-500">This is a plain-language summary of how the site works. It is not legal advice.</p>
      </div>
    </div>
  );
}
