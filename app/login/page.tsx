"use client";
import { FormEvent, useState } from "react";

export default function LoginPage() {
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const r = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_code: code.trim(), password }),
      });
      const d = await r.json();
      if (!r.ok) {
        setError(d.message ?? "ورود ناموفق بود.");
        setLoading(false);
        return;
      }
      window.location.href = "/dashboard";
    } catch {
      setError("ارتباط با سامانه برقرار نشد. دوباره تلاش کنید.");
      setLoading(false);
    }
  }

  return (
    <main className="auth">
      <style>{`
        .auth {
          background-image: url("https://upload.wikimedia.org/wikipedia/commons/2/26/Shushtar_Historical_Hydraulic_System_Panorama.jpg") !important;
          background-position: center 56% !important;
          background-size: cover !important;
          background-repeat: no-repeat !important;
        }
        .auth-photo-credit {
          position: fixed;
          left: 12px;
          bottom: 10px;
          z-index: 5;
          color: rgba(235,247,255,.82);
          background: rgba(2,12,28,.58);
          border: 1px solid rgba(120,200,245,.25);
          border-radius: 8px;
          padding: 5px 9px;
          font-size: 9px;
          text-decoration: none;
          backdrop-filter: blur(8px);
          direction: rtl;
          text-align: center;
        }
        .auth-photo-credit a { color: #a9e5ff; text-decoration: underline; text-underline-offset: 2px; }
        }
        .auth-photo-credit:hover { color: #fff; background: rgba(2,20,45,.82); }
        @media (max-width: 600px) {
          .auth {
            background-image: url("https://upload.wikimedia.org/wikipedia/commons/9/93/Shushtar_Historical_Hydraulic_System_1.jpg") !important;
            background-position: center center !important;
            background-size: cover !important;
          }
          .auth-photo-credit { left: 8px; bottom: 7px; font-size: 8px; }
        }
      `}</style>
      <div className="auth-brand">
        <div className="auth-brand-mark">
          <img src="/app-icon.svg?v=20261207-logo" alt="شعار سامانه راهبرد شوشتر" />
        </div>
        <h1>سامانه راهبرد شوشتر</h1>
        <p>مدیریت هوشمند، برای آینده‌ای روشن‌تر</p>
      </div>
      <form className="card" onSubmit={submit}>
        <div className="auth-card-brand"><span className="auth-lock">⌑</span><b>راهبرد شوشتر</b></div>
        <h2>ورود به سامانه</h2>
        <p>برای ورود امن به سامانه راهبرد شوشتر، مشخصات حساب خود را وارد کنید.</p>
        <label>
          کد کاربری
          <input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="username" placeholder="کد کاربری خود را وارد کنید" required />
        </label>
        <label>
          رمز عبور
          <span style={{ position: "relative", display: "block", marginTop: 7 }}>
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="رمز عبور خود را وارد کنید"
              required
              style={{ width: "100%", boxSizing: "border-box" }}
            />
            <button
              className="password-visibility-toggle"
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "پنهان کردن رمز عبور" : "نمایش رمز عبور"}
              aria-pressed={showPassword}
              title={showPassword ? "پنهان کردن رمز" : "نمایش رمز"}
              style={{ position: "absolute", left: -25, top: "50%", transform: "translateY(-50%)" }}
            >
              {showPassword ? (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7M9.9 5.2A10.8 10.8 0 0112 5c5.2 0 8.8 4.2 10 7-.4 1-1.2 2.2-2.4 3.3M6.2 6.3C3.8 7.8 2.5 10 2 12c1.2 2.8 4.8 7 10 7 1.4 0 2.7-.3 3.8-.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              ) : (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                  <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8"/>
                </svg>
              )}
            </button>
          </span>
        </label>
        {error && <div className="error">{error}</div>}
        <button className="button" disabled={loading}>
          {loading ? "در حال احراز هویت…" : "ورود امن به سامانه"}
        </button>
      </form>
      <div className="auth-photo-credit">
        تصویر دسکتاپ: <a href="https://commons.wikimedia.org/wiki/File:Shushtar_Historical_Hydraulic_System_Panorama.jpg" target="_blank" rel="noreferrer">Iman Yari</a>
        · تصویر موبایل: <a href="https://commons.wikimedia.org/wiki/File:Shushtar_Historical_Hydraulic_System_1.jpg" target="_blank" rel="noreferrer">Alireza-Obohat</a>
        · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>
      </div>
    </main>
  );
}
