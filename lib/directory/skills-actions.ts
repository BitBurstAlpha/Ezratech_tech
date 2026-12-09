"use server";
import { randomUUID } from "node:crypto";
import { withSkillActor, type Skill } from "./skill-store";

export async function readStudentSkills() {
  return withSkillActor("student", async (sql, user) => ({
    role: (await sql<{role_id:string;title:string}[]>`select c.role_id,r.title from ezra_demo.student_career_roles c join ezra_demo.job_roles r on r.id=c.role_id where c.user_id=${user}`)[0] ?? null,
    skills: await sql<Skill[]>`select s.id,s.name,s.category,s.description,s.is_active from ezra_demo.skills s join ezra_demo.job_role_skills m on m.skill_id=s.id join ezra_demo.student_career_roles c on c.role_id=m.job_role_id where c.user_id=${user} and s.is_active order by s.category,s.name`,
    selected: await sql<{name:string}[]>`select s.name from ezra_demo.student_skills p join ezra_demo.skills s on s.id=p.skill_id where p.user_id=${user} and p.selected order by s.name`
  }));
}

export async function readAdminSkills() {
  return withSkillActor("admin", async sql => ({
    skills: await sql<Skill[]>`select id,name,category,description,is_active from ezra_demo.skills order by category,name`,
    mappings: await sql<{job_role_id:string;skill_id:string}[]>`select job_role_id,skill_id from ezra_demo.job_role_skills`
  }));
}

export async function manageSkill(form: FormData) {
  try {
    return await withSkillActor("admin", async sql => {
      const id=String(form.get("id")??""), name=String(form.get("name")??"").trim();
      const category=String(form.get("category")??"").trim(), description=String(form.get("description")??"").trim();
      if (!name || name.length>100 || !category || category.length>100 || description.length>2000) throw Error("Check the skill name, category and description.");
      if (id) {
        const changed=await sql`update ezra_demo.skills set name=${name},category=${category},description=${description},is_active=${form.has("active")},updated_at=now() where id=${id}`;
        if (!changed.count) throw Error("Skill no longer exists.");
      } else await sql`insert into ezra_demo.skills(name,slug,category,description,is_active) values(${name},${name.toLowerCase().replace(/[^a-z0-9]+/g,"-")+"-"+randomUUID()},${category},${description},${form.has("active")})`;
      return {ok:true,message:"Skill saved."};
    });
  } catch(error) {return {ok:false,message:(error as {code?:string}).code==="23505"?"Skill already exists.":error instanceof Error?error.message:"Unable to save skill."};}
}

export async function setRoleSkill(roleId:string,skillId:string,assigned:boolean) {
  try {
    return await withSkillActor("admin",async sql => {
      if(assigned) await sql`insert into ezra_demo.job_role_skills(job_role_id,skill_id) values(${roleId},${skillId}) on conflict do nothing`;
      else await sql`delete from ezra_demo.job_role_skills where job_role_id=${roleId} and skill_id=${skillId}`;
      return {ok:true,message:"Role skills updated."};
    });
  } catch {return {ok:false,message:"Unable to update role skills."};}
}
