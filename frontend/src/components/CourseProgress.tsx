
import Image from 'next/image';
import type { ProgressResponse } from '@/types/progress';

type CourseProgressProps = {
  courses: ProgressResponse['course_progress'];
};

export default function CourseProgress({
  courses,
}: CourseProgressProps) {
  return (
    <section aria-label="Course progress">
      <h2 className="text-xl font-semibold text-slate-900">
        Course Progress
      </h2>

      <p className="mt-2 text-sm text-slate-500">
        Track your progress across all courses.
      </p>

      {courses.length === 0 && (
        <p className="mt-6 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
          No course progress yet.
        </p>
      )}

      <div className="mt-6 space-y-4">
        {courses.map((course) => {
          const percentage = Math.min(
            100,
            Math.max(0, course.progress_percentage)
          );

          const isCompleted =
            course.total_lessons > 0 &&
            course.completed_lessons >= course.total_lessons;

          const isNotStarted =
            course.completed_lessons === 0;

          return (
            <div
              key={course.course_id}
              className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
            >
              {/* Course information */}
              <div className="flex items-center gap-3">
                <Image
                  src="/images/image13.png"
                  alt=""
                  width={64}
                  height={64}
                  className="h-14 w-14 shrink-0 rounded-full object-contain"
                />

                <div className="min-w-0 flex-1">
                  <h3 className="break-words font-semibold text-slate-900">
                    {course.title}
                  </h3>

                  <p className="mt-1 text-sm text-slate-500">
                    {course.completed_lessons} of{' '}
                    {course.total_lessons} lessons completed
                  </p>
                </div>

                <span className="shrink-0 text-xl font-bold text-violet-600">
                  {percentage}%
                </span>
              </div>

              {/* Progress bar */}
              <div
                role="progressbar"
                aria-label={`${course.title} progress`}
                aria-valuenow={percentage}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-4 h-3 overflow-hidden rounded-full bg-violet-100"
              >
                <div
                  className="h-full rounded-full bg-linear-to-r from-violet-500 to-indigo-600 transition-all duration-300"
                  style={{
                    width: `${percentage}%`,
                  }}
                />
              </div>

              {/* Course status */}
              <div className="mt-3">
                {isCompleted ? (
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-green-700">
                    <span aria-hidden="true">✓</span>
                    Course completed
                  </span>
                ) : (
                  <span className="text-sm font-medium text-slate-500">
                    {isNotStarted
                      ? 'Not started'
                      : 'In progress'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
