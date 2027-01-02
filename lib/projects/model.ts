export type ProjectInput = {
  title: string; description: string; category: string; required_skills: string[];
  objectives: string[]; deliverables: string[]; duration_weeks: number | null;
  starts_on: string | null; ends_on: string | null; application_deadline: string | null;
  capacity: number | null; primary_supervisor_id: string | null;
};

export const emptyProjectInput: ProjectInput = {
  title: "", description: "", category: "", required_skills: [], objectives: [], deliverables: [],
  duration_weeks: null, starts_on: null, ends_on: null, application_deadline: null,
  capacity: 1, primary_supervisor_id: null,
};

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const date = /^\d{4}-\d{2}-\d{2}$/;
const strings = (value: unknown) => Array.isArray(value) && value.every(item => typeof item === "string" && item.trim().length > 0 && item.length <= 300);

export function validateProjectInput(value: ProjectInput, submit: boolean): string | null {
  if (!value.title.trim() || value.title.length > 200) return "Enter a project title of at most 200 characters.";
  if (value.description.length > 10000 || value.category.length > 100 ||
    !strings(value.required_skills) || !strings(value.objectives) || !strings(value.deliverables)) return "Check the project details and list entries.";
  if (value.duration_weeks !== null && (!Number.isInteger(value.duration_weeks) || value.duration_weeks < 1 || value.duration_weeks > 104)) return "Enter a duration from 1 to 104 weeks.";
  if (value.capacity !== null && (!Number.isInteger(value.capacity) || value.capacity < 1 || value.capacity > 100)) return "Enter a student capacity from 1 to 100.";
  if ([value.starts_on, value.ends_on, value.application_deadline].some(item => item !== null && !date.test(item))) return "Enter valid project dates.";
  if (value.starts_on && value.ends_on && value.starts_on > value.ends_on) return "The end date must follow the start date.";
  if (value.application_deadline && value.starts_on && value.application_deadline > value.starts_on) return "The application deadline must be on or before the start date.";
  if (value.primary_supervisor_id !== null && !uuid.test(value.primary_supervisor_id)) return "Choose a company supervisor.";
  if (submit && (!value.description.trim() || !value.category.trim() || !value.required_skills.length ||
    !value.objectives.length || !value.deliverables.length || !value.duration_weeks || !value.capacity ||
    !value.starts_on || !value.ends_on || !value.application_deadline || !value.primary_supervisor_id))
    return "Complete every project field and choose a supervisor before submitting.";
  return null;
}
