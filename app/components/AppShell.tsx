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
  const [notificationData, setNotificationData] = useState<any>({ unread_count: 0, unread_messages: [], activity: [], active_missions: [], is_leader: false, is_area: false });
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
  const visible = nav.filter((item) => item.href !== "/battalion-posts" && item.label !== "گزارشات گردان‌های ناحیه" && item.label !== "گزارشات گردان های ناحیه" && (!item.roles.length || (role && item.roles.includes(role)) || (item.href === "/reports" && me?.can_review) || (item.href === "/messages" && me?.can_message) || (item.href === "/session" && (me?.responsible_group_ids?.length > 0)) || (item.href === "/calendar" && (me?.responsible_group_ids?.length > 0))));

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
    ["/dashboard", "/reports/new", "/reports/mine", "/reports"].includes(item.href)
  );
  const management = visible.filter((item) =>
    ["/messages", "/session", "/performance", "/users", "/forces", "/organization", "/areas", "/bases", "/categories", "/files", "/analytics", "/audit", "/daily-message", "/telegram", "/settings"].includes(item.href)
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
        <div className="brand" style={{ justifyContent: "center", position: "relative", minHeight: 150, padding: "8px 4px 16px" }}>
          <img
            src={"data:image/webp;base64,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"}
            alt="سامانه راهبرد شوشتر"
            width={160}
            height={160}
            style={{ width: 160, height: 160, maxWidth: "100%", objectFit: "contain", display: "block" }}
          />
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
