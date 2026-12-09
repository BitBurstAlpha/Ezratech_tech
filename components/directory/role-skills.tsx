"use client";
import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { readStudentSkills } from "@/lib/directory/skills-actions";

export function RoleSkills({selected,onChange}:{selected:string[];onChange:(skills:string[])=>void}) {
  const [data,setData]=useState<Awaited<ReturnType<typeof readStudentSkills>>|null>(null);
  const [error,setError]=useState("");
  useEffect(()=>{let live=true;readStudentSkills().then(value=>{if(live)setData(value);},()=>{if(live)setError("Skills could not be loaded. Retry to continue.");});return()=>{live=false;};},[]);
  if (!data) return <div role="status" className="rounded-lg bg-section p-4">{error||"Loading skills…"}{error&&<button type="button" className="ml-3 text-dashboard-blue underline" onClick={()=>{setError("");void readStudentSkills().then(setData,()=>setError("Skills could not be loaded."));}}>Retry</button>}</div>;
  if (!data.role) return <p role="status" className="rounded-lg bg-section p-4">Select a career role in Step 3 to see its skills.</p>;
  if (!data.skills.length) return <p role="status" className="rounded-lg bg-section p-4">No active skills are mapped to {data.role.title} yet.</p>;
  const current=selected;
  return <div className="space-y-5"><p className="text-sm text-muted">Skills for <strong>{data.role.title}</strong>. Select skills you already have.</p>{[...new Set(data.skills.map(skill=>skill.category))].map(category=><fieldset key={category}><legend className="mb-3 font-semibold">{category}</legend><div className="grid gap-2 sm:grid-cols-2">{data.skills.filter(skill=>skill.category===category).map(skill=><button type="button" key={skill.id} aria-pressed={current.includes(skill.name)} onClick={()=>onChange(current.includes(skill.name)?current.filter(name=>name!==skill.name):[...current,skill.name])} className={`flex items-center gap-3 rounded-lg border p-3 text-left text-sm ${current.includes(skill.name)?"border-dashboard-blue bg-blue-light text-dashboard-blue":"border-border"}`}><CheckCircle2 aria-hidden size={18}/><span>{skill.name}{skill.description&&<span className="block text-xs text-muted">{skill.description}</span>}</span></button>)}</div></fieldset>)}</div>;
}
