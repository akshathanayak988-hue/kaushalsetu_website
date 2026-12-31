import { Link } from 'react-router-dom';
import { useLang } from '@/context/LanguageContext';
import Logo from '@/components/Logo';
import { CONTACT_EMAIL, CONTACT_PHONE, phoneHref } from '@/lib/contact';
import { Briefcase, GraduationCap, Building2, Landmark, Mail, Phone, MapPin } from 'lucide-react';

export default function Footer() {
  const { tx } = useLang();
  return (
    <footer className="border-t border-gray-200 bg-gray-100/60 dark:border-gray-800 dark:bg-gray-900/40">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="space-y-3">
            <Logo />
            <p className="text-sm text-gray-600 dark:text-gray-400 max-w-xs">
              Connecting local youth with skill training, job opportunities, and government schemes across India.
            </p>
          </div>

          <div>
            <h4 className="font-display text-base font-semibold text-gray-900 dark:text-white mb-3">Explore</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/jobs" className="flex items-center gap-2 text-gray-600 hover:text-primary-600 dark:text-gray-400"><Briefcase className="h-4 w-4" /> Jobs</Link></li>
              <li><Link to="/courses" className="flex items-center gap-2 text-gray-600 hover:text-primary-600 dark:text-gray-400"><GraduationCap className="h-4 w-4" /> Courses</Link></li>
              <li><Link to="/schemes" className="flex items-center gap-2 text-gray-600 hover:text-primary-600 dark:text-gray-400"><Landmark className="h-4 w-4" /> Schemes</Link></li>
              <li><Link to="/companies" className="flex items-center gap-2 text-gray-600 hover:text-primary-600 dark:text-gray-400"><Building2 className="h-4 w-4" /> Companies</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-base font-semibold text-gray-900 dark:text-white mb-3">Quick Links</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/about" className="text-gray-600 hover:text-primary-600 dark:text-gray-400">About Us</Link></li>
              <li><Link to="/register" className="text-gray-600 hover:text-primary-600 dark:text-gray-400">Register</Link></li>
              <li><Link to="/login" className="text-gray-600 hover:text-primary-600 dark:text-gray-400">Login</Link></li>
              <li><Link to="/share-job" className="text-gray-600 hover:text-primary-600 dark:text-gray-400">Employers: share a job</Link></li>
              <li><Link to="/about#contact" className="text-gray-600 hover:text-primary-600 dark:text-gray-400">Contact</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-base font-semibold text-gray-900 dark:text-white mb-3">Contact</h4>
            <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
              {CONTACT_EMAIL && <li><a href={`mailto:${CONTACT_EMAIL}`} className="flex items-center gap-2 hover:text-primary-600"><Mail className="h-4 w-4" /> {CONTACT_EMAIL}</a></li>}
              {CONTACT_PHONE && <li><a href={phoneHref(CONTACT_PHONE)} className="flex items-center gap-2 hover:text-primary-600"><Phone className="h-4 w-4" /> {CONTACT_PHONE}</a></li>}
              {!CONTACT_EMAIL && !CONTACT_PHONE && <li><Link to="/about#contact" className="flex items-center gap-2 hover:text-primary-600"><Mail className="h-4 w-4" /> Send us a message</Link></li>}
              <li className="flex items-center gap-2"><MapPin className="h-4 w-4" /> Moodbidri, Karnataka</li>
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-gray-200 pt-6 dark:border-gray-700">
          <p className="text-center text-sm text-gray-500 dark:text-gray-400">
            &copy; {new Date().getFullYear()} KaushalSetu. {tx('Empowering local talent across India.')}
          </p>
          <p className="mt-2 text-center text-xs text-gray-500 dark:text-gray-400">
            <Link to="/privacy" className="underline-offset-4 hover:underline">{tx('Privacy Policy')}</Link> · <Link to="/terms" className="underline-offset-4 hover:underline">{tx('Terms of Use')}</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
