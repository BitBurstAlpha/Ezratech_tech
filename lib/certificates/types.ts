export type DemoReceipt = { reference: string; completedAt: string; pricePence: number };
export type Certificate = {
  studentId: string; name: string; courseId: string; title: string; description: string;
  minutes: number; completedAt: string; issuedAt: string; reference: string;
};
export type PracticeCourse = {
  receipt: DemoReceipt; started: boolean; completed: string[]; certificate: Certificate | null;
};
export type PracticeCourses = Record<string, PracticeCourse>;

export function certificateDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value));
}
