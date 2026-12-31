import { useLang } from '@/context/LanguageContext';
import { Link } from 'react-router-dom';
import { Bell, Check } from 'lucide-react';
import { useNotifications } from '@/hooks/useNotifications';
import { useAuth } from '@/context/AuthContext';
import { Loader } from '@/components/Loader';
import { timeAgo } from '@/lib/utils';

export default function Notifications() {
  const { tx } = useLang();
  const { loading: authLoading } = useAuth();
  const { notifications, markRead, markAllRead } = useNotifications();

  if (authLoading) return <Loader />;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{tx('Notifications')}</h1>
        {notifications.some((n) => !n.is_read) && (
          <button onClick={markAllRead} className="btn-secondary text-xs">
            <Check className="h-4 w-4" /> {tx('Mark all read')}
          </button>
        )}
      </div>

      {notifications.length > 0 ? (
        <div className="space-y-2">
          {notifications.map((n) => (
            <button
              key={n.id}
              onClick={() => markRead(n.id)}
              className={`w-full text-left card flex items-start gap-3 ${
                !n.is_read ? 'border-primary-200 bg-primary-50/50 dark:border-primary-800 dark:bg-primary-950/30' : ''
              }`}
            >
              <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg ${!n.is_read ? 'bg-primary-100 text-primary-600 dark:bg-primary-900' : 'bg-gray-100 text-gray-400'}`}>
                <Bell className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900 dark:text-white">{n.title}</p>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5">{n.message}</p>
                <p className="text-xs text-gray-400 mt-1">{tx(timeAgo(n.created_at))}</p>
              </div>
              {!n.is_read && <div className="h-2 w-2 rounded-full bg-primary-600 flex-shrink-0 mt-2" />}
            </button>
          ))}
        </div>
      ) : (
        <div className="text-center py-20">
          <Bell className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-4 text-gray-500">{tx('No notifications yet')}</p>
          <Link to="/" className="btn-primary mt-4">{tx('Back to Home')}</Link>
        </div>
      )}
    </div>
  );
}
