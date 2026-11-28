import { DevelopmentResult } from "./development/development-result";
export type ResultStudent = { name: string; careerGoal: string };
export function AssessmentResults(student: ResultStudent) { return <DevelopmentResult {...student} />; }
