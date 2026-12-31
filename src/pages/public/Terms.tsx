import { Link } from 'react-router-dom';
import { CONTACT_EMAIL } from '@/lib/contact';

export default function Terms() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl font-semibold text-gray-900 dark:text-white">Terms of Use</h1>
      <p className="mt-1 text-sm text-gray-500">Last updated: 26 December 2026</p>
      <div className="mt-6 space-y-6 text-sm leading-6 text-gray-700 dark:text-gray-300 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-gray-900 dark:[&_h2]:text-white [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        <section>
          <p>By using KaushalSetu you agree to these terms. They are short. Please also read our <Link className="underline" to="/privacy">Privacy Policy</Link>.</p>
        </section>
        <section>
          <h2>What KaushalSetu is</h2>
          <p>A free website that lists jobs, skill courses and government schemes for Moodbidri and nearby towns. We connect people with opportunities. We are not an employer, a recruiter, a training provider or a government body.</p>
        </section>
        <section>
          <h2>No guarantees, and never pay for a job</h2>
          <ul>
            <li>We do not promise any job, interview, salary or course result.</li>
            <li>Listings are posted by employers, by our staff, or taken from partner sites such as Occupee. We check what we reasonably can, but we cannot guarantee that every listing is accurate, current or still open. Check details with the employer before you act.</li>
            <li><b>KaushalSetu never charges job seekers, and no genuine employer should ask you to pay money to get a job.</b> If someone asks you for money, do not pay, and tell us.</li>
            <li>Course links and scheme information come from the providers and official sources. Fees, dates and eligibility can change. Confirm on the provider's or government's own site.</li>
          </ul>
        </section>
        <section>
          <h2>Your account</h2>
          <ul>
            <li>Give true information. Keep your password private. You are responsible for what happens under your account.</li>
            <li>One person, one account. Do not pretend to be someone else or another business.</li>
            <li>You can delete your account at any time in Settings.</li>
          </ul>
        </section>
        <section>
          <h2>Rules for everyone</h2>
          <p>Do not:</p>
          <ul>
            <li>post fake, misleading, illegal or discriminatory jobs, or jobs that ask job seekers for money;</li>
            <li>collect other people's details from the site, or use the site to send spam;</li>
            <li>try to break, overload or get around the security of the site;</li>
            <li>upload files that contain viruses or that you have no right to share.</li>
          </ul>
          <p className="mt-2">We may remove content, or suspend or delete an account, that breaks these rules.</p>
        </section>
        <section>
          <h2>Employers</h2>
          <p>If you post or share a job you confirm that the job is real, that you are allowed to offer it, that the details are true, and that you will not ask applicants for payment. We may check by phone or email before a job goes live, and we may remove it at any time.</p>
        </section>
        <section>
          <h2>Job seekers</h2>
          <p>The match score and any AI or automatic analysis are only guides built from the details you entered and the details on a listing. They are not advice, an assessment, or a promise. When you apply, the employer decides what happens next.</p>
        </section>
        <section>
          <h2>Our responsibility</h2>
          <p>We provide the site "as it is" and work to keep it running and accurate. To the extent the law allows, we are not responsible for losses that come from using it, from the decisions of employers or training providers, or from the content of other websites we link to.</p>
        </section>
        <section>
          <h2>Law and contact</h2>
          <p>These terms follow the laws of India. Any dispute goes to the courts at Mangaluru, Karnataka. Questions: {CONTACT_EMAIL ? <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> : <Link className="underline" to="/about#contact">contact form</Link>}.</p>
        </section>
        <p className="text-xs text-gray-500">This is a plain-language summary. It is not legal advice. The site owner should have a lawyer read it before launch.</p>
      </div>
    </div>
  );
}
