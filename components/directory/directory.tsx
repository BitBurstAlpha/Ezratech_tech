"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BriefcaseBusiness,
  Building2,
  Check,
  Code2,
  ChartColumn,
  Megaphone,
  Users,
  BrainCircuit,
} from "lucide-react";
import {
  changeDirectory,
  readDirectory,
  type Role,
  type Department,
  type RequestRow,
} from "@/lib/directory/actions";

type Section = "departments" | "roles" | "requests";
type Props = {
  audience: "admin" | "student" | "sme";
  section?: Section;
  projectRole?: string;
  onSelect?: (role: string, title?: string) => void;
};
type Dialog = {
  action: "department" | "role" | "request" | "approve" | "reject";
  item?: Department | Role | RequestRow;
};
const field =
  "block w-full rounded-lg border border-border bg-white px-3 py-2 text-ink";
const button =
  "rounded-lg border border-border bg-white px-4 py-2 text-sm font-semibold text-dashboard-blue hover:bg-blue-light";
const primary =
  "rounded-lg bg-dashboard-blue px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const categoryIcons: Record<string, typeof Building2> = {
  IT: Code2,
  Finance: ChartColumn,
  Marketing: Megaphone,
  "Human Resources": Users,
  "AI & Data": BrainCircuit,
};
const sections = {
  departments: "Departments",
  roles: "Job roles",
  requests: "Job role requests",
};

export function Directory({
  audience,
  section = "roles",
  projectRole = "",
  onSelect,
}: Props) {
  const [data, setData] = useState<Awaited<
    ReturnType<typeof readDirectory>
  > | null>(null);
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const [search, setSearch] = useState(""),
    [department, setDepartment] = useState("");
  const [modal, setModal] = useState<Dialog | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const load = useCallback(async () => {
    try {
      setData(await readDirectory(audience));
    } catch {
      setMessage(
        "Directory unavailable. Check your portal sign-in and try again.",
      );
    }
  }, [audience]);
  useEffect(() => {
    let current = true;
    readDirectory(audience).then(
      (result) => {
        if (current) setData(result);
      },
      () => {
        if (current)
          setMessage(
            "Directory unavailable. Check your portal sign-in and try again.",
          );
      },
    );
    return () => {
      current = false;
    };
  }, [audience]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
  }, [modal]);
  async function save(action: string, form: FormData) {
    setBusy(true);
    try {
      const result = await changeDirectory(action, form);
      setMessage(result.message);
      if (result.ok) {
        close();
        if (action === "select") {
          const role = data?.roles.find((r) => r.id === form.get("id"));
          if (role) onSelect?.(role.id, role.title);
        }
        await load();
      }
    } catch {
      setMessage(
        "Connection interrupted. Reload the directory to check your changes.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (!data)
    return (
      <p role="status" className="rounded-xl border border-border bg-white p-4">
        {message || "Loading directory…"}{" "}
        {message && (
          <button
            type="button"
            className={button}
            onClick={() => {
              setMessage("");
              void load();
            }}
          >
            Retry
          </button>
        )}
      </p>
    );
  const { departments, roles, requests } = data;
  const admin = audience === "admin",
    sme = audience === "sme";
  const selected = sme ? projectRole : data.selected;
  const activeDepartment =
    department ||
    (sme ? roles.find((r) => r.id === selected)?.department_id : "") ||
    "";
  const matches = (name: string) =>
    name.toLowerCase().includes(search.trim().toLowerCase());
  const filtered = roles.filter(
    (r) =>
      (activeDepartment ? r.department_id === activeDepartment : !sme) &&
      matches(r.title),
  );
  const departmentName = (id: string) =>
    departments.find((d) => d.id === id)?.name ?? "";
  const rows =
    section === "departments"
      ? departments.filter((d) => matches(d.name))
      : section === "roles"
        ? filtered
        : requests.filter((r) =>
            matches(
              r.proposed_role_title + " " + r.company_name + " " + r.status,
            ),
          );
  const item = modal?.item;
  const reviewing = modal?.action === "approve" || modal?.action === "reject";
  function close() {
    dialog.current?.close();
    setModal(null);
  }
  function open(value: Dialog) {
    setMessage("");
    setModal(value);
  }
  return (
    <section className="space-y-5 rounded-xl border border-border bg-white p-4 sm:p-6">
      {admin ? (
        <>
          <nav className="flex flex-wrap gap-2" aria-label="Directory sections">
            {(Object.keys(sections) as Section[]).map((k) => (
              <Link
                className={button}
                aria-current={section === k ? "page" : undefined}
                key={k}
                href={"/admin/directory/" + k}
              >
                {sections[k]}
              </Link>
            ))}
            <Link className={button} href="/admin/directory/skills">Skills</Link>
          </nav>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              [departments.length, "Departments"],
              [roles.length, "Job roles"],
              [
                requests.filter((r) => r.status === "pending").length,
                "Pending requests",
              ],
            ].map(([n, label]) => (
              <div key={label} className="rounded-lg bg-section p-4">
                <strong className="text-2xl">{n}</strong>
                <p>{label}</p>
              </div>
            ))}
          </div>
        </>
      ) : (
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <BriefcaseBusiness aria-hidden size={22} />
          {sme ? "Project job role" : "Explore career roles"}
        </h2>
      )}
      <div className="flex flex-wrap items-end gap-4">
        {section === "roles" && (
          <label className="grid flex-1 gap-1 text-sm">
            Department
            <select
              className={field}
              aria-label="Department"
              value={activeDepartment}
              onChange={(e) => {
                setDepartment(e.target.value);
                if (sme) onSelect?.("");
              }}
            >
              <option value="">
                {sme ? "Choose a department" : "All departments"}
              </option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="grid flex-1 gap-1 text-sm">
          Search {sections[section].toLowerCase()}
          <input
            type="search"
            className={field}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        {admin && section !== "requests" && (
          <button
            type="button"
            className={primary}
            onClick={() =>
              open({ action: section === "roles" ? "role" : "department" })
            }
          >
            Create {section === "roles" ? "job role" : "department"}
          </button>
        )}
        {sme && (
          <button
            type="button"
            className={button}
            onClick={() => open({ action: "request" })}
          >
            Request New Job Role
          </button>
        )}
      </div>
      {admin && rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                {[
                  "Name",
                  section === "departments" ? "Assigned roles" : "Department",
                  "Status",
                  "Actions",
                ].map((h) => (
                  <th className="p-2" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const request = "proposed_role_title" in row;
                return (
                  <tr key={row.id} className="border-t border-border align-top">
                    <td className="p-2 font-medium">
                      {request
                        ? row.proposed_role_title
                        : "name" in row
                          ? row.name
                          : row.title}
                      <p className="font-normal text-muted">
                        {request
                          ? row.company_name + " · " + row.reason
                          : row.description}
                      </p>
                      {request && row.admin_notes && (
                        <p>Review notes · {row.admin_notes}</p>
                      )}
                    </td>
                    <td className="p-2">
                      {request
                        ? departmentName(row.requested_department_id)
                        : "name" in row
                          ? roles.filter((r) => r.department_id === row.id)
                              .length
                          : departmentName(row.department_id)}
                    </td>
                    <td className="p-2">
                      <span className="rounded-full bg-section px-2 py-1">
                        {request
                          ? row.status
                          : row.is_active
                            ? "Active"
                            : "Inactive"}
                      </span>
                    </td>
                    <td className="p-2">
                      {request ? (
                        row.status === "pending" && (
                          <div className="flex gap-2">
                            {(["approve", "reject"] as const).map((action) => (
                              <button
                                className={button}
                                key={action}
                                onClick={() => open({ action, item: row })}
                              >
                                {action === "approve" ? "Approve" : "Reject"}
                              </button>
                            ))}
                          </div>
                        )
                      ) : (
                        <button
                          className={button}
                          onClick={() =>
                            open({
                              action: "name" in row ? "department" : "role",
                              item: row,
                            })
                          }
                        >
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {!admin && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((role) => {
            const Category =
              categoryIcons[departmentName(role.department_id)] ??
              BriefcaseBusiness;
            return (
              <button
                type="button"
                key={role.id}
                aria-pressed={selected === role.id}
                disabled={busy}
                className={
                  "space-y-2 rounded-xl border p-4 text-left hover:border-primary " +
                  (selected === role.id
                    ? "border-primary bg-blue-light"
                    : "border-border")
                }
                onClick={() => {
                  if (sme) onSelect?.(role.id, role.title);
                  else {
                    const form = new FormData();
                    form.set("id", role.id);
                    void save("select", form);
                  }
                }}
              >
                <Category aria-hidden className="text-dashboard-blue" size={22} />
                <strong className="block">{role.title}</strong>
                <span className="block text-sm text-muted">
                  {role.description}
                </span>
                {selected === role.id && (
                  <span className="flex items-center gap-1 text-sm text-dashboard-blue">
                    <Check size={16} />
                    Selected
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
      {!rows.length && (
        <p className="rounded-lg bg-section p-4 text-muted">
          {sme && !activeDepartment
            ? "Choose a department to see available roles."
            : "No matching entries."}
        </p>
      )}
      {!modal && <p role="status">{message}</p>}
      {modal &&
        createPortal(
          <dialog
            ref={dialog}
            aria-labelledby="directory-dialog-title"
            onCancel={close}
            className="fixed inset-0 m-auto max-h-[90dvh] w-[min(30rem,94vw)] overflow-auto rounded-xl border border-border p-6 backdrop:bg-black/40"
          >
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                e.stopPropagation();
                void save(modal.action, new FormData(e.currentTarget));
              }}
            >
              <h2 id="directory-dialog-title" className="text-xl font-semibold">
                {reviewing
                  ? modal.action === "approve"
                    ? "Approve request"
                    : "Reject request"
                  : modal.action === "request"
                    ? "Request New Job Role"
                    : (item ? "Edit " : "Create ") +
                      (modal.action === "role" ? "job role" : "department")}
              </h2>
              <input type="hidden" name="id" value={item?.id ?? ""} />
              {reviewing && item && "proposed_role_title" in item && (
                <p>
                  {item.proposed_role_title} ·{" "}
                  {departmentName(item.requested_department_id)}
                </p>
              )}
              {!reviewing && (
                <>
                  {modal.action !== "department" && (
                    <label className="block">
                      Department
                      <select
                        required
                        name="department"
                        className={field}
                        defaultValue={
                          item && "department_id" in item
                            ? item.department_id
                            : activeDepartment
                        }
                      >
                        <option value="">Choose a department</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label className="block">
                    {modal.action === "department"
                      ? "Department name"
                      : "Role title"}
                    <input
                      required
                      maxLength={100}
                      name="title"
                      className={field}
                      defaultValue={
                        item && "name" in item
                          ? item.name
                          : item && "title" in item
                            ? item.title
                            : ""
                      }
                    />
                  </label>
                </>
              )}
              <label className="block">
                {reviewing
                  ? "Review notes"
                  : modal.action === "request"
                    ? "Reason for requesting this role"
                    : "Description"}
                <textarea
                  required={modal.action === "request"}
                  maxLength={2000}
                  name="description"
                  className={field}
                  defaultValue={
                    item && "description" in item ? item.description : ""
                  }
                />
              </label>
              {admin && !reviewing && (
                <label className="flex gap-2">
                  <input
                    type="checkbox"
                    name="active"
                    defaultChecked={
                      !item || ("is_active" in item && item.is_active)
                    }
                  />
                  Active
                </label>
              )}
              <p role="status">{message}</p>
              <div className="flex gap-2">
                <button type="button" className={button} onClick={close}>
                  Cancel
                </button>
                <button className={primary} disabled={busy}>
                  {busy
                    ? "Saving…"
                    : modal.action === "request"
                      ? "Submit request"
                      : "Confirm changes"}
                </button>
              </div>
            </form>
          </dialog>,
          document.body,
        )}
    </section>
  );
}
