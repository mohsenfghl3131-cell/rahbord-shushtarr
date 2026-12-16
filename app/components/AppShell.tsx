"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

type Props = { children: ReactNode };
type NavItem = {
  label: string;
  href: string;
  icon: string;
  roles: readonly string[];
};

const nav: readonly NavItem[] = [
  { label: "داشبورد", href: "/dashboard", icon: "⌂", roles: [] },
  { label: "ثبت گزارش", href: "/reports/new", icon: "＋", roles: [] },
  { label: "گزارش ستاد", href: "/staff-reports", icon: "▣", roles: ["deputy", "battalion_commander", "section_manager"] },
  { label: "گزارش‌های من", href: "/reports/mine", icon: "▤", roles: [] },
  { label: "همه گزارش‌ها", href: "/reports", icon: "☷", roles: ["main_admin", "deputy", "battalion_commander", "area_manager"] },
  { label: "ارسال نامه", href: "/messages", icon: "✉", roles: [] },
  { label: "ماموریت‌ها", href: "/session", icon: "◉", roles: ["main_admin", "deputy", "battalion_commander", "area_manager"] },
  { label: "تقویم مأموریت‌ها", href: "/calendar", icon: "▦", roles: ["main_admin", "deputy", "battalion_commander", "area_manager"] },
  { label: "ارزیابی عملکرد", href: "/performance", icon: "★", roles: ["main_admin", "deputy", "battalion_commander", "area_manager", "area_force"] },
  { label: "کاربران", href: "/users", icon: "♟", roles: ["main_admin", "deputy", "battalion_commander"] },
  { label: "نیروها", href: "/forces", icon: "♟", roles: ["main_admin", "deputy", "battalion_commander", "area_manager"] },
  { label: "چارت سازمانی", href: "/organization", icon: "⌘", roles: ["main_admin", "deputy", "battalion_commander"] },
  { label: "حوزه‌ها", href: "/areas", icon: "⌖", roles: ["main_admin", "deputy", "battalion_commander", "area_manager"] },
  { label: "پایگاه‌ها", href: "/bases", icon: "⌂", roles: ["main_admin", "deputy", "battalion_commander", "area_manager", "area_force"] },
  { label: "رسانه محله", href: "/media-neighborhood", icon: "◎", roles: ["main_admin", "deputy", "battalion_commander", "area_manager", "area_force", "section_manager"] },
  { label: "اکانت‌ها", href: "/accounts", icon: "＠", roles: ["main_admin", "deputy", "battalion_commander", "area_manager", "area_force", "section_manager"] },
  { label: "دسته‌بندی‌ها", href: "/categories", icon: "▦", roles: ["main_admin", "deputy", "battalion_commander"] },
  { label: "فایل‌ها", href: "/files", icon: "▣", roles: [] },
  { label: "گزارش ماهانه و تحلیلی", href: "/analytics", icon: "⌁", roles: ["main_admin", "deputy", "battalion_commander", "area_manager"] },
  { label: "لاگ‌ها", href: "/audit", icon: "◷", roles: ["main_admin", "deputy", "battalion_commander"] },
  { label: "مدیریت پیام روز", href: "/daily-message", icon: "✦", roles: ["main_admin", "deputy", "battalion_commander"] },
  { label: "اتصال تلگرام", href: "/telegram", icon: "➤", roles: ["main_admin", "deputy", "battalion_commander"] },
  { label: "تنظیمات", href: "/settings", icon: "⚙", roles: ["main_admin", "deputy", "battalion_commander"] }
] as const;

const roles: Record<string, string> = {
  main_admin: "مدیر اصلی",
  deputy: "معاون",
  battalion_commander: "فرمانده گردان",
  area_manager: "مدیر حوزه",
  area_force: "نیروی حوزه",
  section_manager: "مسئول بخش"
};

const pageTitles: Record<string, string> = {
  "/dashboard": "سامانه راهبرد شوشتر",
  "/reports/new": "ثبت گزارش جدید",
  "/staff-reports": "گزارش ستاد",
  "/reports/mine": "گزارش‌های من",
  "/reports": "همه گزارش‌ها",
  "/messages": "ارسال نامه و صندوق نامه‌ها",
  "/scores": "ماموریت‌ها",
  "/session": "ماموریت‌ها",
  "/calendar": "تقویم مأموریت‌ها",
  "/performance": "ارزیابی و رتبه‌بندی عملکرد",
  "/users": "مدیریت کاربران",
  "/forces": "نیروهای حوزه‌ها",
  "/organization": "چارت سازمانی",
  "/areas": "مدیریت حوزه‌ها",
  "/bases": "پایگاه‌ها و چارت حوزه‌ها",
  "/media-neighborhood": "رسانه محله",
  "/accounts": "اکانت‌ها",
  "/categories": "دسته‌بندی‌ها",
  "/files": "فایل‌ها",
  "/analytics": "گزارش عملکرد ماهانه و تحلیلی",
  "/audit": "لاگ‌های سامانه",
  "/settings": "تنظیمات",
  "/telegram": "اتصال تلگرام",
  "/daily-message": "مدیریت پیام روز"
};

export default function AppShell({ children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<any>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  const [notificationData, setNotificationData] = useState<any>({ unread_count: 0, unread_messages: [], activity: [], active_missions: [], media_update_reminders: [], is_leader: false, is_area: false });
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [quickSearchQuery, setQuickSearchQuery] = useState("");
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [installAvailable, setInstallAvailable] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("rahbord-theme");
    const initial = saved === "light" ? "light" : "dark";
    setTheme(initial);
    document.documentElement.dataset.theme = initial;
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    window.localStorage.setItem("rahbord-theme", next);
  };

  useEffect(() => {
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then(setMe)
      .catch(() => null);
  }, []);

  useEffect(() => {
    let alive = true;
    const loadNotifications = () => fetch("/api/notifications", { cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((data) => { if (alive && data) setNotificationData(data); }).catch(() => null);
    loadNotifications();
    const timer = window.setInterval(loadNotifications, 30000);
    return () => { alive = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    const ready = (event: Event) => { const detail = (event as CustomEvent).detail; if (detail) { setInstallPrompt(detail); setInstallAvailable(true); } };
    const installed = () => { setInstallPrompt(null); setInstallAvailable(false); };
    window.addEventListener("rahbord-install-ready", ready);
    window.addEventListener("appinstalled", installed);
    return () => { window.removeEventListener("rahbord-install-ready", ready); window.removeEventListener("appinstalled", installed); };
  }, []);

  const installApp = async () => {
    if (!installPrompt) {
      alert("برای نصب، منوی سه‌نقطه مرورگر Chrome را باز کن و گزینه «نصب برنامه» یا «افزودن به صفحه اصلی» را بزن.");
      return;
    }
    try {
      await installPrompt.prompt();
      await installPrompt.userChoice;
      setInstallPrompt(null);
      setInstallAvailable(false);
    } catch {
      alert("نصب خودکار در این مرورگر در دسترس نیست. از منوی Chrome گزینه «نصب برنامه» را انتخاب کن.");
    }
  };

  useEffect(() => {
    setMobileOpen(false);
    setNotificationsOpen(false);
    setQuickSearchOpen(false);
    setQuickSearchQuery("");
  }, [pathname]);

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setQuickSearchOpen(true);
      }
      if (event.key === "Escape") setQuickSearchOpen(false);
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setMobileOpen(false); };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKeyDown); document.body.style.overflow = ""; };
  }, [mobileOpen]);

  const role = me?.profile?.role;
  const isShamsaManager = (me?.responsible_groups ?? []).some((g: any) => String(g.name ?? "").normalize("NFKC").replace(/[يى]/g, "ی").replace(/ك/g, "ک").includes("شمسا"));
  const visible = nav.filter((item) => item.href !== "/battalion-posts" && item.label !== "گزارشات گردان‌های ناحیه" && item.label !== "گزارشات گردان های ناحیه" && ((item.href === "/media-neighborhood" || item.href === "/accounts") ? (["main_admin", "deputy", "battalion_commander", "area_manager", "area_force"].includes(role) || isShamsaManager) : (!item.roles.length || (role && item.roles.includes(role)) || (item.href === "/reports" && me?.can_review) || (item.href === "/messages" && me?.can_message) || (item.href === "/session" && (me?.responsible_group_ids?.length > 0)) || (item.href === "/calendar" && (me?.responsible_group_ids?.length > 0)))));

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    if (pathname === href) return true;
    return href !== "/reports" && href !== "/users" && pathname.startsWith(href + "/");
  };

  const initials = me?.profile?.display_name?.slice(0, 1) ?? "ر";
  const pageTitle =
    pageTitles[pathname] ??
    (pathname.startsWith("/reports/") ? "گزارش‌ها" : pathname.startsWith("/users/") ? "کاربران" : "راهبرد شوشتر");

  const closeMobile = () => setMobileOpen(false);

  const renderNav = (items: readonly NavItem[]) =>
    items.map((item) => {
      const active = isActive(item.href);
      return (
        <Link
          key={item.href}
          href={item.href}
          className={active ? "active" : ""}
          aria-current={active ? "page" : undefined}
          onClick={closeMobile}
        >
          <span className="nav-icon">{item.icon}</span>
          <span className="nav-label">{item.label}</span>
        </Link>
      );
    });

  const workspace = visible.filter((item) =>
    ["/dashboard", "/reports/new", "/staff-reports", "/reports/mine", "/reports"].includes(item.href)
  );
  const management = visible.filter((item) =>
    ["/messages", "/session", "/performance", "/users", "/forces", "/organization", "/areas", "/bases", "/categories", "/files", "/media-neighborhood", "/accounts", "/analytics", "/audit", "/daily-message", "/telegram", "/settings"].includes(item.href)
  );

  return (
    <div className={"app-shell unified-shell" + (collapsed ? " sidebar-collapsed" : "")}>
      {mobileOpen && (
        <button
          className="sidebar-backdrop"
          aria-label="بستن منو"
          onClick={closeMobile}
          type="button"
        />
      )}

      <aside className={"sidebar" + (mobileOpen ? " open" : "")} aria-label="ناوبری سامانه">
        <div className="brand" style={{ justifyContent: "center", position: "relative", minHeight: 52, padding: "4px", background: "transparent", border: 0, boxShadow: "none" }}>
          <button type="button" className="sidebar-mobile-back" onClick={closeMobile} aria-label="بستن پنل و بازگشت" title="بازگشت به صفحه">→ <span>بازگشت</span></button>
        </div>

        <div className="sidebar-controls">
          <button
            type="button"
            className="sidebar-collapse"
            aria-label={collapsed ? "باز کردن نوار کناری" : "جمع کردن نوار کناری"}
            title={collapsed ? "باز کردن نوار کناری" : "جمع کردن نوار کناری"}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? "»" : "«"}
          </button>
        </div>

        <div className="sidebar-scroll">
          <div className="sidebar-section">
            <span>فضای کاری</span>
            <nav>{renderNav(workspace)}</nav>
          </div>

          <div className="sidebar-section">
            <span>مدیریت سامانه</span>
            <nav>{renderNav(management)}</nav>
          </div>
        </div>

        <div className="sidebar-install-wrap">
          <button type="button" className="sidebar-install-button" onClick={installApp} title="نصب اپلیکیشن راهبرد شوشتر" aria-label="نصب اپلیکیشن راهبرد شوشتر">
            <span className="sidebar-install-icon">⇩</span>
            <span className="nav-label">{installAvailable ? "نصب اپلیکیشن" : "نصب برنامه"}</span>
          </button>
        </div>

        <div className="sidebar-profile">
          <Link href="/profile" className="sidebar-user" onClick={closeMobile}>
            <div className="avatar sidebar-avatar">{initials}</div>
            <div>
              <b>{me?.profile?.display_name ?? "کاربر سامانه"}</b>
              <small>{roles[role] ?? "در حال بارگذاری"}</small>
            </div>
            <span>‹</span>
          </Link>
          <Link className="sidebar-logout" href="/logout" onClick={closeMobile}>
            <span>↪</span>
            خروج امن
          </Link>
        </div>
      </aside>

      {collapsed && typeof document !== "undefined" && createPortal(
        <button
          type="button"
          className="sidebar-reopen-edge"
          aria-label="باز کردن منوی کناری"
          title="باز کردن منوی کناری"
          onClick={() => setCollapsed(false)}
        >
          ‹
        </button>,
        document.body
      )}

      <div className="main">
        <header className="header unified-header">
          <button
            className="menu-toggle"
            type="button"
            aria-label="منوی سامانه"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((value) => !value)}
          >
            <span />
            <span />
            <span />
          </button>

          <button type="button" className="header-back-button" aria-label="بازگشت به صفحه قبل" title="بازگشت" onClick={() => { if (pathname !== "/dashboard" && window.history.length > 2) router.back(); else if (pathname !== "/dashboard") router.push("/dashboard"); }}>← <span>بازگشت</span></button>

          <div className="header-context">
            <span>سامانه مدیریت و پایش</span>
            <b>{pageTitle}</b>
          </div>
          <button className="theme-toggle" type="button" onClick={toggleTheme} aria-label={theme === "dark" ? "فعال‌سازی تم روشن" : "فعال‌سازی تم تاریک"} title={theme === "dark" ? "حالت روشن" : "حالت تاریک"}>
            <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
            <small>{theme === "dark" ? "روشن" : "تاریک"}</small>
          </button>

          <button
            className="notification-bell site-refresh-button"
            type="button"
            aria-label="بروزرسانی و رفرش سایت"
            title="بروزرسانی و رفرش سایت"
            onClick={() => window.location.reload()}
          >
            <span aria-hidden="true">↻</span>
          </button>

          <div className="notification-wrap">
            <button className={"notification-bell" + (notificationsOpen ? " active" : "")} type="button" aria-label="اعلان‌ها" aria-expanded={notificationsOpen} title="اعلان‌ها" onClick={() => setNotificationsOpen((value) => !value)}>
              <span aria-hidden="true">🔔</span>
              {notificationData.unread_count > 0 && <i>{notificationData.unread_count > 99 ? "۹۹+" : notificationData.unread_count}</i>}
            </button>
            {notificationsOpen && (
              <section className="notification-panel" aria-label="مرکز اعلان‌ها">
                <div className="notification-head">
                  <div><b>مرکز اعلان‌ها</b><small>به‌روزرسانی خودکار هر ۳۰ ثانیه</small></div>
                  <button type="button" aria-label="بستن اعلان‌ها" onClick={() => setNotificationsOpen(false)}>×</button>
                </div>
                <div className="notification-scroll">
                  <Link className="notification-summary" href="/messages" onClick={() => setNotificationsOpen(false)}>
                    <span className="notification-icon">✉</span><span><b>{notificationData.unread_count || 0} نامه خوانده‌نشده</b><small>مشاهده صندوق نامه‌ها</small></span>
                  </Link>
                  {notificationData.unread_messages?.length > 0 && <>
                    <div className="notification-section-title">نامه‌های جدید</div>
                    {notificationData.unread_messages.map((item: any) => <Link className="notification-row" key={item.id} href="/messages" onClick={() => setNotificationsOpen(false)}><b>{item.subject || "بدون موضوع"}</b><span>فرستنده: {item.sender?.display_name || "کاربر سامانه"}</span></Link>)}
                  </>}
                  {notificationData.is_leader && <>
                    <div className="notification-section-title">فعالیت مدیران و کاربران</div>
                    {notificationData.activity?.length ? notificationData.activity.map((item: any) => <div className="notification-row" key={item.id}><b>{item.title}</b><span>{item.detail}</span></div>) : <div className="notification-empty">فعالیت تازه‌ای ثبت نشده است</div>}
                  </>}
                  {notificationData.is_area && notificationData.media_update_reminders?.length > 0 && <>
                    <div className="notification-section-title">یادآوری ماهانه به‌روزرسانی اعضای رسانه</div>
                    {notificationData.media_update_reminders.map((item: any) => <Link className="notification-row" key={item.id} href="/media-neighborhood" onClick={() => setNotificationsOpen(false)}><b>{item.media_name}</b><span>{item.area_name} · تعداد ثبت‌شده: {Number(item.member_count || 0).toLocaleString("fa-IR")} نفر · نیازمند به‌روزرسانی این ماه</span></Link>)}
                  </>}
                  {notificationData.is_area && <>
                    <div className="notification-section-title">مأموریت‌های در حال اجرا</div>
                    {notificationData.active_missions?.length ? notificationData.active_missions.map((item: any) => <Link className="notification-row" key={item.id} href="/scores" onClick={() => setNotificationsOpen(false)}><b>{item.title}</b><span>{item.group}{item.deadline_at ? " · مهلت: " + new Date(item.deadline_at).toLocaleDateString("fa-IR") : ""}</span></Link>) : <div className="notification-empty">مأموریت فعالی وجود ندارد</div>}
                  </>}
                </div>
                <div className="notification-foot"><Link href="/messages" onClick={() => setNotificationsOpen(false)}>رفتن به صندوق نامه‌ها ←</Link></div>
              </section>
            )}
          </div>

          <div className="header-spacer" />

          <Link className="header-profile" href="/profile">
            <span className="header-live" />
            {me?.profile?.display_name ?? "کاربر"}
          </Link>
        </header>

        {children}
      </div>
    </div>
  );
}

// Deployment refresh: removed legacy battalion reports navigation; keep the sidebar aligned with current modules.
