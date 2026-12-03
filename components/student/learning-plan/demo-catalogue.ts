// Presentation data only. Checkout and learning access use server-owned package and assignment records.
export const formatDemoPrice = (pence: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
const courses = [
  { key: "planning", title: "Planning Tasks & Milestones for SME Projects", kind: "Mandatory", category: "Project Delivery", rating: 4.9, students: 1420, image: "project-delivery", alt: "Workspace for organising tasks and project milestones", description: "Organise work and communicate changes to project milestones." },
  { key: "communication", title: "Communicating Project Risks to Stakeholders", kind: "Mandatory", category: "Communication", rating: 4.8, students: 1185, image: "risk-communication", alt: "Colleagues discussing a project together", description: "Explain project risks and next steps to a stakeholder." },
  { key: "updates", title: "Writing Professional Project Updates", kind: "Mandatory", category: "Communication", rating: 4.7, students: 960, image: "stakeholder-updates", alt: "Project team reviewing printed analytics reports", description: "Write clear updates on progress, risks and next steps." },
  { key: "preview-sql", title: "SQL & Data Modelling", kind: "Optional", category: "Data Analytics", rating: 4.9, students: 2340, image: "sql-analytics", alt: "Analyst comparing a document with information on screen", description: "Explore queries and data models for repeatable reporting." },
  { key: "preview-powerbi", title: "Power BI Dashboards", kind: "Optional", category: "Data Analytics", rating: 4.8, students: 1890, image: "powerbi-dashboards", alt: "Business charts on a laptop during a team meeting", description: "Explore dashboard design and ways to present business measures." },
  { key: "preview-python", title: "Python Data Workflows", kind: "Optional", category: "Technical", rating: 4.6, students: 1050, image: "python-automation", alt: "Technology team collaborating on a software project", description: "Explore data preparation, validation and reporting with Python." },
] as const;

export const demoCatalogue = courses.map(course => ({ ...course, pricePence: 5000 }));
export type DemoCourse = (typeof demoCatalogue)[number];
