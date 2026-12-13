import { curricula } from "@/components/student/learning-plan/curriculum";
import type { PracticeCourse } from "./types";

export function practiceCourseComplete(courseId: string, record?: PracticeCourse | null) {
  const modules = Object.hasOwn(curricula, courseId) ? curricula[courseId as keyof typeof curricula] : null;
  const lessons = modules?.flatMap(module => module.lessons.map(lesson => lesson.id));
  return !!record && !!lessons?.length && lessons.every(id => record.completed.includes(id));
}
