export type Lesson = {
  id: string; title: string; minutes: number; objective: string; teaching: string;
  example: string; question: string; answer: string; code?: string;
};
export type CourseModule = { title: string; lessons: Lesson[] };
export function lesson(id: string, title: string, minutes: number, objective: string, teaching: string,
  example: string, question: string, answer: string, code?: string): Lesson {
  return { id, title, minutes, objective, teaching, example, question, answer, code };
}
