import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-6xl font-bold text-primary-700 dark:text-accent-400">404</p>
      <h1 className="text-xl font-semibold text-gray-900 dark:text-white">This page does not exist</h1>
      <p className="text-sm text-gray-600 dark:text-gray-300">The link may be old or mistyped.</p>
      <div className="flex gap-3"><Link to="/" className="btn-primary">Go home</Link><Link to="/jobs" className="btn-secondary">Find jobs</Link></div>
    </div>
  );
}
