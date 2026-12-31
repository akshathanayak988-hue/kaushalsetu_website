import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { ToastProvider } from '@/context/ToastContext';
import { SavedJobsProvider } from '@/context/SavedJobsContext';
import ErrorBoundary from '@/components/ErrorBoundary';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ProtectedRoute from '@/components/ProtectedRoute';

import Home from '@/pages/public/Home';
import Jobs from '@/pages/public/Jobs';
import JobDetails from '@/pages/public/JobDetails';
import Courses from '@/pages/public/Courses';
import CourseDetails from '@/pages/public/CourseDetails';
import Schemes from '@/pages/public/Schemes';
import Companies from '@/pages/public/Companies';
import CompanyProfilePage from '@/pages/public/CompanyProfilePage';
import About from '@/pages/public/About';
import Login from '@/pages/auth/Login';
import Register from '@/pages/auth/Register';
import ForgotPassword from '@/pages/auth/ForgotPassword';
import ResetPassword from '@/pages/auth/ResetPassword';
import Privacy from '@/pages/public/Privacy';
import Terms from '@/pages/public/Terms';
import Notifications from '@/pages/Notifications';
import ShareJob from '@/pages/public/ShareJob';
import NotFound from '@/pages/NotFound';
import { usePageMeta } from '@/hooks/usePageMeta';
import Onboarding from '@/pages/onboarding/Onboarding';
import { Loader2 } from 'lucide-react';

import CandidateSetup from '@/pages/candidate/Setup';
import CandidateAnalysis from '@/pages/candidate/Analysis';
import CandidateSkills from '@/pages/candidate/Skills';
import CandidateSettings from '@/pages/candidate/Settings';
import AdminJobs from '@/pages/admin/ManageJobs';
import CandidateDashboard from '@/pages/candidate/Dashboard';
import CandidateProfile from '@/pages/candidate/Profile';
import MyApplications from '@/pages/candidate/MyApplications';
import SavedJobs from '@/pages/candidate/SavedJobs';
import MyCourses from '@/pages/candidate/MyCourses';
import Recommendations from '@/pages/candidate/Recommendations';

import CompanyDashboard from '@/pages/company/Dashboard';
import PostJob from '@/pages/company/PostJob';
import ManageJobs from '@/pages/company/ManageJobs';
import Applicants from '@/pages/company/Applicants';
import CompanyProfile from '@/pages/company/CompanyProfilePage';
import IntegrationSettings from '@/pages/company/IntegrationSettings';

import TrainerDashboard from '@/pages/trainer/Dashboard';

import AdminDashboard from '@/pages/admin/Dashboard';
import ApproveCompanies from '@/pages/admin/ApproveCompanies';
import ManageUsers from '@/pages/admin/ManageUsers';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

/** Signed-out visitors land on the sign-in page; signed-in users get Home. */
function RootGate() {
  const { session, profile, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary-600" />
      </div>
    );
  }
  if (session && profile && profile.onboarding_completed === false && profile.role !== 'admin') {
    return <Navigate to="/onboarding" replace />;
  }
  if (session && profile?.role === 'candidate') return <Navigate to="/candidate/dashboard" replace />;
  return session ? <Home /> : <Login />;
}

const CHROMELESS = ['/login', '/register', '/forgot-password', '/reset-password', '/onboarding', '/candidate/setup'];

const META: [RegExp, string, string][] = [
  [/^\/$|^\/home$/, '', 'Find local jobs, free skill courses and government schemes in Moodbidri and nearby.'],
  [/^\/jobs$/, 'Jobs in Moodbidri and nearby', 'Search real job listings near Moodbidri by title, location, salary, education and experience.'],
  [/^\/share-job/, 'Share a job', 'Local employers: send us your job opening for free.'],
  [/^\/jobs\//, 'Job details', 'Job details, requirements and how to apply.'],
  [/^\/courses$/, 'Courses and training', 'Free and paid courses checked by us, with direct links to the provider.'],
  [/^\/courses\//, 'Course details', 'Course details and enrolment.'],
  [/^\/schemes/, 'Government schemes', 'Government skill and employment schemes you may qualify for.'],
  [/^\/companies/, 'Companies', 'Approved employers hiring near you.'],
  [/^\/about/, 'About and contact', 'About KaushalSetu and how to contact us.'],
  [/^\/login/, 'Sign in', 'Sign in to your KaushalSetu account.'],
  [/^\/register/, 'Create account', 'Create a free KaushalSetu account.'],
  [/^\/forgot-password/, 'Forgot password', 'Get a link to choose a new password.'],
  [/^\/reset-password/, 'New password', 'Choose a new password for your account.'],
  [/^\/privacy/, 'Privacy Policy', 'What personal information KaushalSetu keeps, why, and how to delete it.'],
  [/^\/terms/, 'Terms of Use', 'The rules for using KaushalSetu.'],
  [/^\/candidate\/dashboard/, 'My dashboard', 'Your personalised jobs, courses and learning plan.'],
  [/^\/candidate\/analysis/, 'My profile analysis', 'Your skills summary, strengths and learning roadmap.'],
  [/^\/candidate\/profile/, 'My profile', 'Edit your profile.'],
  [/^\/candidate\/setup/, 'Set up your profile', 'Tell us about your skills and education.'],
  [/^\/candidate\/skills/, 'My skills', 'Manage your skills and what you want to learn.'],
  [/^\/candidate\/saved/, 'Saved jobs', 'Jobs you saved.'],
  [/^\/candidate\/applications/, 'My applications', 'Track your job applications.'],
  [/^\/candidate\/settings|^\/settings/, 'Settings', 'Account settings.'],
  [/^\/admin/, 'Admin', 'Administration.'],
];

import LoginReveal from '@/components/LoginReveal';
import ParticleField from '@/components/ParticleField';
import { useTheme } from '@/context/ThemeContext';

function Layout() {
  const { theme } = useTheme();
  const { session } = useAuth();
  const { pathname } = useLocation();
  const m = META.find(([rx]) => rx.test(pathname));
  usePageMeta(m ? m[1] : 'Page not found', m ? m[2] : 'This page does not exist.');
  const bare = CHROMELESS.includes(pathname) || (pathname === '/' && !session);
  const authPage = ['/login', '/register', '/forgot-password', '/reset-password'].includes(pathname) || (pathname === '/' && !session);
  return (
    <div className="relative z-10 flex min-h-screen flex-col bg-gray-50 dark:bg-transparent">
      {!authPage && theme === 'dark' && <ParticleField className="!fixed -z-10" />}
      <LoginReveal />
      {!bare && <Navbar />}
      <main className="flex-1">
        <AppRoutes />
      </main>
      {!bare && <Footer />}
    </div>
  );
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<RootGate />} />
      <Route path="/home" element={<Home />} />
      <Route path="/jobs" element={<Jobs />} />
      <Route path="/share-job" element={<ShareJob />} />
      <Route path="/jobs/:id" element={<JobDetails />} />
      <Route path="/courses" element={<Courses />} />
      <Route path="/courses/:id" element={<CourseDetails />} />
      <Route path="/schemes" element={<Schemes />} />
      <Route path="/companies" element={<Companies />} />
      <Route path="/companies/:id" element={<CompanyProfilePage />} />
      <Route path="/about" element={<About />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/onboarding" element={<Onboarding />} />

      {/* Notifications */}
      <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />

      {/* Candidate */}
      <Route path="/candidate/setup" element={<CandidateSetup />} />
      <Route path="/candidate/analysis" element={<ProtectedRoute roles={['candidate']}><CandidateAnalysis /></ProtectedRoute>} />
      <Route path="/candidate/skills" element={<ProtectedRoute roles={['candidate']}><CandidateSkills /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><CandidateSettings /></ProtectedRoute>} />
      <Route path="/candidate/settings" element={<ProtectedRoute roles={['candidate']}><CandidateSettings /></ProtectedRoute>} />
      <Route path="/candidate/dashboard" element={<ProtectedRoute roles={['candidate']}><CandidateDashboard /></ProtectedRoute>} />
      <Route path="/candidate/profile" element={<ProtectedRoute roles={['candidate']}><CandidateProfile /></ProtectedRoute>} />
      <Route path="/candidate/applications" element={<ProtectedRoute roles={['candidate']}><MyApplications /></ProtectedRoute>} />
      <Route path="/candidate/saved" element={<ProtectedRoute roles={['candidate']}><SavedJobs /></ProtectedRoute>} />
      <Route path="/candidate/courses" element={<ProtectedRoute roles={['candidate']}><MyCourses /></ProtectedRoute>} />
      <Route path="/candidate/recommendations" element={<ProtectedRoute roles={['candidate']}><Recommendations /></ProtectedRoute>} />

      {/* Company */}
      <Route path="/company/dashboard" element={<ProtectedRoute roles={['company']}><CompanyDashboard /></ProtectedRoute>} />
      <Route path="/company/post-job" element={<ProtectedRoute roles={['company']}><PostJob /></ProtectedRoute>} />
      <Route path="/company/post-job/:id" element={<ProtectedRoute roles={['company']}><PostJob /></ProtectedRoute>} />
      <Route path="/company/manage-jobs" element={<ProtectedRoute roles={['company']}><ManageJobs /></ProtectedRoute>} />
      <Route path="/company/applicants" element={<ProtectedRoute roles={['company']}><Applicants /></ProtectedRoute>} />
      <Route path="/company/profile" element={<ProtectedRoute roles={['company']}><CompanyProfile /></ProtectedRoute>} />
      <Route path="/company/integration" element={<ProtectedRoute roles={['company']}><IntegrationSettings /></ProtectedRoute>} />

      {/* Trainer */}
      <Route path="/trainer/dashboard" element={<ProtectedRoute roles={['trainer']}><TrainerDashboard /></ProtectedRoute>} />

      {/* Admin */}
      <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="/admin/dashboard" element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>} />
      <Route path="/admin/companies" element={<ProtectedRoute roles={['admin']}><ApproveCompanies /></ProtectedRoute>} />
      <Route path="/admin/jobs" element={<ProtectedRoute roles={['admin']}><AdminJobs /></ProtectedRoute>} />
      <Route path="/admin/users" element={<ProtectedRoute roles={['admin']}><ManageUsers /></ProtectedRoute>} />

      {/* Catch-all redirect */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <SavedJobsProvider>
              <BrowserRouter>
                <ScrollToTop />
                <ErrorBoundary><Layout /></ErrorBoundary>
              </BrowserRouter>
            </SavedJobsProvider>
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
