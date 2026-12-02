"use client";

import AppShell from "@/app/components/AppShell";
import { useEffect, useState } from "react";
import Link from "next/link";

const roleLabels: Record<string, string> = {
  main_admin: "مدیر اصلی",
  deputy: "معاونت",
  battalion_commander: "فرمانده گردان",
  area_manager: "مسئول مجازی حوزه",
  area_force: "نیروی حوزه",
  section_manager: "مسئول بخش",
};
const roleOptions = Object.entries(roleLabels);

export default function Users() {
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [areas, setAreas] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [busy, setBusy] = useState("");
  const [deleting, setDeleting] = useState("");
  const [editing, setEditing] = useState<any>(null);
  const [draft, setDraft] = useState({ display_name: "", role: "area_force", area_ids: [] as string[], group_ids: [] as string[] });

  async function load() {
    setError("");
    const [usersRes, meRes, areasRes, groupsRes] = await Promise.all([
      fetch("/api/users"),
      fetch("/api/me"),
      fetch("/api/areas"),
      fetch("/api/categories"),
    ]);
    const usersData = await usersRes.json();
    const meData = await meRes.json();
    const areasData = areasRes.ok ? await areasRes.json() : { areas: [] };
    const groupsData = groupsRes.ok ? await groupsRes.json() : { groups: [] };
    if (!usersRes.ok) throw new Error(usersData.message || "دریافت کاربران انجام نشد.");
    setUsers(usersData.users ?? []);
    setSelectedId(current => current || usersData.users?.[0]?.id || "");
    setAreas(areasData.areas ?? []);
    setGroups(groupsData.groups ?? []);
    setIsAdmin(["main_admin", "deputy"].includes(meData.profile?.role));
  }

  useEffect(() => { load().catch(e => setError(e.message)); }, []);

  function beginEdit(user: any) {
    setEditing(user);
    setDraft({
      display_name: user.display_name ?? "",
      role: user.role ?? "area_force",
      area_ids: (user.user_area_access ?? []).map((x: any) => x.area_id).filter(Boolean),
      group_ids: (user.category_group_responsibles ?? []).map((x: any) => x.group_id).filter(Boolean),
    });
    setError("");
    setNotice("");
  }

  async function saveEdit() {
    if (!editing) return;
    setBusy(editing.id);
    setError("");
    setNotice("");
    const res = await fetch("/api/users/" + editing.id, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.message || "ذخیره تغییرات انجام نشد.");
    } else {
      setNotice("اطلاعات و دسترسی‌های کاربر به‌روزرسانی شد.");
      setEditing(null);
      await load();
    }
    setBusy("");
  }

  async function toggleUser(user: any) {
    const next = !user.is_active;
    if (!confirm(next ? "این حساب فعال شود؟" : "این حساب غیرفعال شود؟")) return;
    setBusy(user.id);
    setError("");
    setNotice("");
    const res = await fetch("/api/users/" + user.id, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: next }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.message || "تغییر وضعیت انجام نشد.");
    else {
      setUsers(items => items.map(x => x.id === user.id ? { ...x, is_active: next } : x));
      setNotice("وضعیت حساب کاربر به‌روزرسانی شد.");
    }
    setBusy("");
  }

  async function deleteUser(user: any) {
    if (user.user_code === "ADMIN001") {
      setError("حساب اصلی سامانه قابل حذف نیست.");
      return;
    }
    if (!confirm(`کاربر «${user.display_name}» با تمام دسترسی‌هایش حذف شود؟ این عملیات قابل بازگشت نیست.`)) return;
    setDeleting(user.id);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/users/" + user.id, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "حذف کاربر انجام نشد.");
      } else {
        setUsers(items => items.filter(x => x.id !== user.id));
        if (selectedId === user.id) setSelectedId(users.find(x => x.id !== user.id)?.id ?? "");
        if (editing?.id === user.id) setEditing(null);
        setNotice("حساب کاربر با موفقیت حذف شد.");
      }
    } catch {
      setError("ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید.");
    } finally {
      setDeleting("");
    }
  }

  function toggleArea(areaId: string) {
    setDraft(current => ({
      ...current,
      area_ids: current.area_ids.includes(areaId)
        ? current.area_ids.filter(id => id !== areaId)
        : [...current.area_ids, areaId],
    }));
  }

  function toggleGroup(id: string) { setDraft(current => ({ ...current, group_ids: current.group_ids.includes(id) ? current.group_ids.filter(x => x !== id) : [...current.group_ids, id] })); }

  const filteredUsers = users.filter(user => `${user.display_name ?? ""} ${user.user_code ?? ""} ${roleLabels[user.role] ?? user.role ?? ""}`.toLowerCase().includes(search.trim().toLowerCase()));
  const selectedUser = users.find(user => user.id === selectedId) ?? null;

  return <AppShell><main className="shell unified-page">
    <div className="topbar">
      <div><span className="eyebrow">راهبرد شوشتر</span><h1>مدیریت کاربران</h1><p>مدیریت حساب‌ها، نقش‌ها و دسترسی حوزه‌ای</p></div>
      <Link className="button" href="/users/new">＋ کاربر جدید</Link>
    </div>
    {notice && <div className="notice">{notice}</div>}
    {error && <div className="error">{error}</div>}

    {editing && isAdmin && <section className="form-panel" style={{ marginTop: 18 }}>
      <div className="form-step"><span>✎</span><div><b>ویرایش کاربر: {editing.user_code}</b><small>نام نمایشی، نقش و حوزه‌های مجاز را تنظیم کنید.</small></div></div>
      <label>نام و نام خانوادگی<input value={draft.display_name} onChange={e => setDraft(x => ({ ...x, display_name: e.target.value }))} /></label>
      <label>نقش کاربر<select value={draft.role} onChange={e => setDraft(x => { const nextRole = e.target.value; const wasAreaRole = ["area_manager", "area_force"].includes(x.role); const isAreaRole = ["area_manager", "area_force"].includes(nextRole); return { ...x, role: nextRole, area_ids: nextRole === "section_manager" || (!wasAreaRole && isAreaRole) ? [] : x.area_ids, group_ids: nextRole === "section_manager" ? x.group_ids : [] }; })}>{roleOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      {draft.role === "section_manager" ? <div className="area-access-list"><b>بخش‌های تحت مسئولیت</b><small>مسئول بخش به حوزه‌ای وابسته نیست و فقط گزارش‌های این بخش‌ها را می‌بیند.</small><div className="area-access-options">{groups.map(group => <label key={group.id} className="area-access-option"><input type="checkbox" checked={draft.group_ids.includes(group.id)} onChange={() => toggleGroup(group.id)} /><span>{group.name}</span></label>)}</div></div> : <div className="area-access-list">
        <b>حوزه‌های مجاز</b>
        <div className="area-access-options">
          {areas.map(area => <label key={area.id} className="area-access-option">
            <input type="checkbox" checked={draft.area_ids.includes(area.id)} onChange={() => toggleArea(area.id)} />
            <span>{area.name}</span>
          </label>)}
        </div>
      </div>}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
        <button className="button" disabled={busy === editing.id || !draft.display_name.trim()} onClick={saveEdit}>{busy === editing.id ? "در حال ذخیره…" : "ذخیره تغییرات"}</button>
        <button className="small-btn" onClick={() => setEditing(null)}>انصراف</button>
      </div>
    </section>}

    <section className="users-workspace" style={{ marginTop: 18 }}>
      <aside className="users-list-panel">
        <div className="users-list-heading"><div><b>فهرست کاربران</b><small>{filteredUsers.length} کاربر</small></div></div>
        <label className="users-search"><span>⌕</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="جستجوی نام کاربر..." aria-label="جستجوی نام کاربر" />{search && <button type="button" onClick={() => setSearch("")} aria-label="پاک کردن جستجو">×</button>}</label>
        <div className="users-list">
          {filteredUsers.map(user => <button type="button" key={user.id} className={"users-list-item" + (selectedId === user.id ? " selected" : "")} onClick={() => { setSelectedId(user.id); setEditing(null); }}>
            <span className="users-list-avatar">{user.display_name?.[0] ?? "ک"}</span><span className="users-list-copy"><b>{user.display_name || "بدون نام"}</b><small>{roleLabels[user.role] ?? user.role} · {user.user_code}</small></span><i className={user.is_active ? "user-state active" : "user-state"} title={user.is_active ? "فعال" : "غیرفعال"} />
          </button>)}
          {!filteredUsers.length && <div className="users-list-empty">کاربری با این مشخصات پیدا نشد.</div>}
        </div>
      </aside>
      <section className="users-detail-panel">
        {editing && isAdmin ? <>
          <div className="users-detail-heading"><div><span className="eyebrow">ویرایش اطلاعات</span><h2>{editing.display_name}</h2><p>نام، نقش و دسترسی‌های این کاربر را مدیریت کنید.</p></div><button className="small-btn" onClick={() => setEditing(null)}>بازگشت به اطلاعات</button></div>
          <div className="form-panel users-edit-form">
            <label>نام و نام خانوادگی<input value={draft.display_name} onChange={e => setDraft(x => ({ ...x, display_name: e.target.value }))} /></label>
            <label>نقش کاربر<select value={draft.role} onChange={e => setDraft(x => { const nextRole = e.target.value; const wasAreaRole = ["area_manager", "area_force"].includes(x.role); const isAreaRole = ["area_manager", "area_force"].includes(nextRole); return { ...x, role: nextRole, area_ids: nextRole === "section_manager" || (!wasAreaRole && isAreaRole) ? [] : x.area_ids, group_ids: nextRole === "section_manager" ? x.group_ids : [] }; })}>{roleOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            {draft.role === "section_manager" ? <div className="area-access-list"><b>بخش‌های تحت مسئولیت</b><small>مسئول بخش فقط گزارش‌های بخش‌های تخصیص‌یافته را می‌بیند.</small><div className="area-access-options">{groups.map(group => <label key={group.id} className="area-access-option"><input type="checkbox" checked={draft.group_ids.includes(group.id)} onChange={() => toggleGroup(group.id)} /><span>{group.name}</span></label>)}</div></div> : <div className="area-access-list"><b>حوزه‌های مجاز</b><div className="area-access-options">{areas.map(area => <label key={area.id} className="area-access-option"><input type="checkbox" checked={draft.area_ids.includes(area.id)} onChange={() => toggleArea(area.id)} /><span>{area.name}</span></label>)}</div></div>}
            <div className="users-detail-actions"><button className="button" disabled={busy === editing.id || !draft.display_name.trim()} onClick={saveEdit}>{busy === editing.id ? "در حال ذخیره…" : "ذخیره تغییرات"}</button><button className="small-btn" onClick={() => setEditing(null)}>انصراف</button></div>
          </div>
        </> : selectedUser ? <>
          <div className="users-detail-heading"><div><span className="eyebrow">پرونده کاربر</span><h2>{selectedUser.display_name || "بدون نام"}</h2><p>اطلاعات حساب و سطح دسترسی انتخاب‌شده</p></div><span className={selectedUser.is_active ? "users-status active" : "users-status"}>{selectedUser.is_active ? "● فعال" : "● غیرفعال"}</span></div>
          <div className="users-profile-summary"><div className="users-profile-avatar">{selectedUser.display_name?.[0] ?? "ک"}</div><div><b>{selectedUser.display_name}</b><small>{roleLabels[selectedUser.role] ?? selectedUser.role}</small></div></div>
          <div className="users-info-grid">
            <div><small>نام کاربری / کد</small><b>{selectedUser.user_code || "—"}</b></div><div><small>نقش سازمانی</small><b>{roleLabels[selectedUser.role] ?? selectedUser.role ?? "—"}</b></div>
            <div className="wide"><small>{selectedUser.role === "section_manager" ? "بخش‌های تحت مسئولیت" : "حوزه‌های مجاز"}</small><b>{selectedUser.role === "section_manager" ? (selectedUser.category_group_responsibles ?? []).map((g: any) => g.category_groups?.name).filter(Boolean).join("، ") || "بدون بخش تخصیص‌یافته" : (selectedUser.user_area_access ?? []).map((a: any) => a.areas?.name).filter(Boolean).join("، ") || "بدون حوزه تخصیص‌یافته"}</b></div>
          </div>
          {isAdmin && <div className="users-detail-actions">
            {selectedUser.user_code !== "ADMIN001" && <button className="small-btn" disabled={busy === selectedUser.id} onClick={() => toggleUser(selectedUser)}>{busy === selectedUser.id ? "در حال انجام…" : selectedUser.is_active ? "غیرفعال‌سازی حساب" : "فعال‌سازی حساب"}</button>}
            <button className="button" onClick={() => beginEdit(selectedUser)}>ویرایش اطلاعات و دسترسی</button>
            {selectedUser.user_code !== "ADMIN001" && <button className="small-btn btn-danger" disabled={deleting === selectedUser.id || busy === selectedUser.id} onClick={() => deleteUser(selectedUser)}>{deleting === selectedUser.id ? "در حال حذف…" : "حذف کاربر"}</button>}
          </div>}
        </> : <div className="users-no-selection"><b>کاربری انتخاب نشده است</b><span>برای مشاهده اطلاعات، یک کاربر را از فهرست انتخاب کنید.</span></div>}
      </section>
    </section>
  </main></AppShell>;
}
