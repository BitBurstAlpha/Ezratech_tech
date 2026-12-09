"use client";
import { useEffect, useState } from "react";
import { BookOpenCheck } from "lucide-react";
import { readDirectory, type Role } from "@/lib/directory/actions";
import { manageSkill, readAdminSkills, setRoleSkill } from "@/lib/directory/skills-actions";

export function SkillsManagement() {
  const [data,setData]=useState<Awaited<ReturnType<typeof readAdminSkills>>|null>(null);
  const [roles,setRoles]=useState<Role[]>([]);
  const [roleId,setRoleId]=useState("");
  const [editing,setEditing]=useState<string|null>(null);
  const [message,setMessage]=useState("");
  const [search,setSearch]=useState("");
  async function load() {
    try {const [skills,directory]=await Promise.all([readAdminSkills(),readDirectory("admin")]);setData(skills);setRoles([...directory.roles]);}
    catch {setMessage("Skills unavailable. Check the skills migration and try again.");}
  }
  useEffect(()=>{let active=true;Promise.all([readAdminSkills(),readDirectory("admin")]).then(([skills,directory])=>{if(active){setData(skills);setRoles([...directory.roles]);}},()=>{if(active)setMessage("Skills unavailable. Check the skills migration and try again.");});return()=>{active=false;};},[]);
  if (!data) return <section role="status" className="rounded-xl bg-white p-5">{message||"Loading skills…"}<button type="button" className="ml-3 text-dashboard-blue underline" onClick={()=>void load()}>Retry</button></section>;
  const selectedRole=roleId||roles[0]?.id||"";
  return <section className="space-y-6 rounded-xl border border-border bg-white p-5"><h2 className="flex items-center gap-2 text-xl font-semibold"><BookOpenCheck aria-hidden/>Skills Management</h2>
    <form key={editing??"new"} className="grid gap-3 sm:grid-cols-2" onSubmit={async event=>{event.preventDefault();const result=await manageSkill(new FormData(event.currentTarget));setMessage(result.message);if(result.ok){setEditing(null);await load();}}}>
      <input type="hidden" name="id" value={editing??""}/>
      <label className="grid gap-1 text-sm">Skill name<input required maxLength={100} name="name" className="rounded-lg border border-border p-2" defaultValue={data.skills.find(s=>s.id===editing)?.name??""}/></label>
      <label className="grid gap-1 text-sm">Category<input required maxLength={100} name="category" className="rounded-lg border border-border p-2" defaultValue={data.skills.find(s=>s.id===editing)?.category??""}/></label>
      <label className="grid gap-1 text-sm sm:col-span-2">Description<textarea name="description" maxLength={2000} className="rounded-lg border border-border p-2" defaultValue={data.skills.find(s=>s.id===editing)?.description??""}/></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={data.skills.find(s=>s.id===editing)?.is_active??true}/>Active</label>
      <div className="flex gap-2"><button className="rounded-lg bg-dashboard-blue px-4 py-2 text-white">{editing?"Save skill":"Create skill"}</button>{editing&&<button type="button" className="rounded-lg border p-2" onClick={()=>setEditing(null)}>Cancel</button>}</div>
    </form>
    <p role="status">{message}</p>
    <label className="grid gap-1 text-sm">Search skills<input type="search" className="rounded-lg border border-border p-2" value={search} onChange={event=>setSearch(event.target.value)}/></label>
    <div className="max-h-72 overflow-auto rounded-lg border border-border"><table className="w-full text-left text-sm"><thead><tr><th className="p-2">Skill</th><th className="p-2">Category</th><th className="p-2">Status</th><th className="p-2">Action</th></tr></thead><tbody>{data.skills.filter(skill=>skill.name.toLowerCase().includes(search.toLowerCase())).map(skill=><tr key={skill.id} className="border-t"><td className="p-2">{skill.name}</td><td className="p-2">{skill.category}</td><td className="p-2">{skill.is_active?"Active":"Inactive"}</td><td className="p-2"><button className="text-dashboard-blue underline" onClick={()=>setEditing(skill.id)}>Edit</button></td></tr>)}</tbody></table></div>
    <label className="grid gap-1 text-sm">Career role<select className="rounded-lg border border-border p-2" value={selectedRole} onChange={event=>setRoleId(event.target.value)}>{roles.map(role=><option key={role.id} value={role.id}>{role.title}</option>)}</select></label>
    <fieldset><legend className="mb-3 font-semibold">Assigned skills</legend><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{data.skills.map(skill=>{const assigned=data.mappings.some(mapping=>mapping.job_role_id===selectedRole&&mapping.skill_id===skill.id);return <label key={skill.id} className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm"><input type="checkbox" checked={assigned} onChange={async event=>{const result=await setRoleSkill(selectedRole,skill.id,event.target.checked);setMessage(result.message);if(result.ok)await load();}}/>{skill.name}</label>;})}</div></fieldset>
  </section>;
}
