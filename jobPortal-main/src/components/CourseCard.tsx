import { Link } from 'react-router-dom';
import { MapPin, Clock, IndianRupee, Award, GraduationCap } from 'lucide-react';
import type { Course } from '@/lib/types';
import { formatDate } from '@/lib/utils';

export default function CourseCard({ course }: { course: Course }) {
  return (
    <Link to={`/courses/${course.id}`} className="card group block animate-fade-in">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            {course.is_government_scheme && (
              <span className="badge bg-accent-100 text-accent-700">
                <Award className="h-3 w-3 mr-1" /> Govt
              </span>
            )}
            <span className="badge bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300 capitalize">
              {course.mode}
            </span>
          </div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-white group-hover:text-primary-600 transition-colors line-clamp-1">
            {course.title}
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5">{course.institute}</p>
        </div>
        {course.certificate_provided && (
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-success-50 text-success-600 dark:bg-success-950">
            <GraduationCap className="h-5 w-5" />
          </div>
        )}
      </div>

      <p className="mt-3 text-sm text-gray-600 dark:text-gray-400 line-clamp-2">{course.description}</p>

      {course.skills_taught.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {course.skills_taught.slice(0, 3).map((skill) => (
            <span key={skill} className="badge bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300">
              {skill}
            </span>
          ))}
          {course.skills_taught.length > 3 && (
            <span className="badge bg-gray-100 text-gray-500">+{course.skills_taught.length - 3}</span>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-500 dark:text-gray-400">
        {course.city && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {course.city}</span>}
        {course.duration && <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {course.duration}</span>}
        <span className="flex items-center gap-1">
          <IndianRupee className="h-3.5 w-3.5" /> {course.fee === 0 ? 'Free' : course.fee.toLocaleString('en-IN')}
        </span>
      </div>

      {course.start_date && (
        <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-3 dark:border-gray-700">
          <span className="text-xs text-gray-500">Starts {formatDate(course.start_date)}</span>
          <span className="text-xs text-gray-500">{course.seats} seats</span>
        </div>
      )}
    </Link>
  );
}
