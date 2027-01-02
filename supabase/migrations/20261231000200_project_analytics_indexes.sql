-- Requirement 5 Milestone 8: company-scoped dashboard and SME overview queries.
create index if not exists sme_projects_company_id_idx on ezra_profiles.sme_projects(company_id);
