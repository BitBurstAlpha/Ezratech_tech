import type { SMEProjectRecord } from "./store";

export function summarizeSMEProjects(projects: SMEProjectRecord[]) {
  return {
    totalProjects: projects.length,
    drafts: projects.filter(project => project.status === "draft").length,
    pendingApprovals: projects.filter(project => project.status === "submitted" || project.pending_revision !== null).length,
    published: projects.filter(project => project.status === "approved" && project.published && project.availability_status !== "archived").length,
    totalApplications: projects.reduce((sum, project) => sum + project.applications_count, 0),
    activeApplicants: projects.reduce((sum, project) => sum + project.active_applicants_count, 0),
    applicationsUnderReview: projects.reduce((sum, project) => sum + project.under_review_count, 0),
    selectedStudents: projects.reduce((sum, project) => sum + project.selected_count, 0),
    availablePlaces: projects.reduce((sum, project) => sum + project.available_places, 0),
  };
}
