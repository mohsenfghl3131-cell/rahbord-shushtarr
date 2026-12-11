"use client";

import AppShell from "@/app/components/AppShell";
import { useMemo, useState } from "react";
import pptxgen from "pptxgenjs";

type SlideDraft = { title: string; bullets: string[]; notes?: string; imageIndex?: number | null; layout?: string };
type ImageInput = { name: string; dataUrl: string; size: number };

const themes = {
  formal: { bg: "10243D", accent: "D7AD55", text: "F7F9FC", muted: "C7D2E0" },
  cinematic: { bg: "07172D", accent: "D9A441", text: "FFFFFF", muted: "C7D4E5" },
  modern: { bg: "101B35", accent: "38C8D8", text: "F5FAFF", muted: "C5D4E8" }
};

export default function PresentationStudio() {
  const [topic, setTopic] = useState("");
  const [brief, setBrief] = useState("");
  const [images, setImages] = useState<ImageInput[]>([]);
  const [slides, setSlides] = useState<SlideDraft[]>([]);
  const [deckTitle, setDeckTitle] = useState("");
  const [theme, setTheme] = useState<keyof typeof themes>("formal");
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState("");
  const [stage, setStage] = useState<"input" | "review">("input");

  const imageSize = useMemo(() => images.reduce((n, x) => n + x.size, 0), [images]);

  async function addImages(files: FileList | null) {
    if (!files) return;
    setMessage("");
    const accepted = Array.from(files).filter(f => f.type.startsWith("image/"));
    if (images.length + accepted.length > 8) { setMessage("حداکثر ۸ تصویر می‌توانید بارگذاری کنید."); return; }
    const tooLarge = accepted.find(f => f.size > 5 * 1024 * 1024);
    if (tooLarge) { setMessage("حجم هر تصویر باید حداکثر ۵ مگابایت باشد."); return; }
    const converted = await Promise.all(accepted.map(file => new Promise<ImageInput>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ name: file.name, dataUrl: String(reader.result), size: file.size });
      reader.onerror = reject;
      reader.readAsDataURL(file);
    })));
    setImages(old => [...old, ...converted]);
  }

  async function createOutline() {
    if (!topic.trim()) { setMessage("موضوع ارائه را وارد کنید."); return; }
    setLoading(true); setMessage("");
    try {
      const response = await fetch("/api/presentations/outline", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topic.trim(), brief: brief.trim(), images: images.map(x => x.dataUrl) })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "ساختار ارائه تولید نشد.");
      setDeckTitle(data.title || topic.trim());
      setSlides(data.slides || []);
      setTheme(data.theme === "cinematic" || data.theme === "modern" ? data.theme : "formal");
      setStage("review");
    } catch (e: any) {
      setMessage(e.message || "ارتباط با سرویس هوش مصنوعی برقرار نشد.");
    } finally { setLoading(false); }
  }

  function updateSlide(index: number, patch: Partial<SlideDraft>) {
    setSlides(old => old.map((slide, i) => i === index ? { ...slide, ...patch } : slide));
  }

  async function exportPptx() {
    if (!slides.length || exporting) return;
    setExporting(true); setMessage("");
    try {
      const pptx = new pptxgen();
      pptx.layout = "LAYOUT_WIDE";
      pptx.author = "سامانه راهبرد شوشتر";
      pptx.subject = topic;
      pptx.title = deckTitle || topic;
      pptx.company = "سامانه راهبرد شوشتر";
      pptx.lang = "fa-IR";
      pptx.theme = { headFontFace: "Tahoma", bodyFontFace: "Tahoma", lang: "fa-IR" };
      const t = themes[theme];
      const W = 13.333, H = 7.5;
      const addBase = (slide: any, n: number) => {
        slide.background = { color: t.bg };
        slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: W, h: 0.12, line: { color: t.accent, transparency: 100 }, fill: { color: t.accent } });
        slide.addText("سامانه راهبرد شوشتر", { x: 0.55, y: 7.08, w: 5.5, h: 0.2, fontFace: "Tahoma", fontSize: 8, color: t.muted, margin: 0, rtlMode: true });
        slide.addText(String(n).padStart(2, "0"), { x: 12.15, y: 7.02, w: 0.55, h: 0.25, fontFace: "Tahoma", fontSize: 9, color: t.accent, align: "center", margin: 0 });
      };
      const cover = pptx.addSlide();
      cover.background = { color: t.bg };
      cover.addShape(pptx.ShapeType.rect, { x: 0.45, y: 0.55, w: 0.12, h: 6.2, line: { color: t.accent, transparency: 100 }, fill: { color: t.accent } });
      cover.addText(deckTitle || topic, { x: 1.05, y: 2.05, w: 10.9, h: 1.45, fontFace: "Tahoma", fontSize: 29, bold: true, color: t.text, align: "right", valign: "mid", rtlMode: true, breakLine: false, margin: 0.08, fit: "shrink" });
      cover.addText("ارائه تهیه‌شده با ابزار هوشمند سامانه راهبرد", { x: 1.1, y: 3.75, w: 10.7, h: 0.45, fontFace: "Tahoma", fontSize: 13, color: t.accent, align: "right", rtlMode: true, margin: 0 });
      if (images[0]) cover.addImage({ data: images[0].dataUrl, x: 9.7, y: 4.65, w: 2.6, h: 1.45, sizing: "contain" });
      slides.forEach((item, i) => {
        const slide = pptx.addSlide(); addBase(slide, i + 2);
        slide.addText(item.title, { x: 0.75, y: 0.55, w: 11.8, h: 0.75, fontFace: "Tahoma", fontSize: 23, bold: true, color: t.accent, align: "right", rtlMode: true, margin: 0.03, fit: "shrink" });
        const image = typeof item.imageIndex === "number" ? images[item.imageIndex] : undefined;
        const hasImage = Boolean(image);
        const textW = hasImage ? 6.8 : 11.8;
        const bulletRuns = item.bullets.map((b: string) => ({ text: b, options: { bullet: { indent: 15 }, hanging: 4, breakLine: true } }));
        slide.addText(bulletRuns, { x: 0.85, y: 1.65, w: textW, h: 4.95, fontFace: "Tahoma", fontSize: 17, color: t.text, align: "right", valign: "mid", rtlMode: true, paraSpaceAfterPt: 18, breakLine: false, margin: 0.1, fit: "shrink" });
        if (image) slide.addImage({ data: image.dataUrl, x: 8.15, y: 1.8, w: 4.25, h: 4.55, sizing: "contain" });
        if (item.notes) slide.addNotes(item.notes);
      });
      await pptx.writeFile({ fileName: (deckTitle || topic).replace(/[\\/:*?"<>|]/g, "-") + ".pptx" });
      setMessage("فایل پاورپوینت آماده و دانلود شد.");
    } catch (e: any) {
      setMessage("ساخت فایل پاورپوینت انجام نشد: " + (e.message || "خطای نامشخص"));
    } finally { setExporting(false); }
  }

  return <AppShell><main className="shell unified-page presentation-studio">
    <div className="topbar"><div><span className="eyebrow">ابزار هوشمند تولید محتوا</span><h1>ساخت پاورپوینت هوشمند</h1><p>از موضوع و تصاویر تا ارائه‌ای منظم و قابل ویرایش</p></div><span className="presentation-chip">نسخه آزمایشی</span></div>
    <div className="presentation-steps"><span className={stage === "input" ? "current" : "done"}>۱. اطلاعات و تصاویر</span><i/><span className={stage === "review" ? "current" : ""}>۲. بازبینی اسلایدها</span><i/><span>۳. دریافت پاورپوینت</span></div>
    {message && <div className="notice" role="status">{message}</div>}
    {stage === "input" ? <section className="presentation-layout">
      <div className="panel presentation-form">
        <div className="panel-title"><div><span className="panel-eyebrow">STEP 01</span><h2>موضوع ارائه را مشخص کنید</h2></div></div>
        <label>عنوان یا موضوع اصلی<input value={topic} onChange={e=>setTopic(e.target.value)} placeholder="مثلاً گزارش عملکرد سه‌ماهه یا معرفی یک طرح فرهنگی"/></label>
        <label>توضیحات و نکات مهم<textarea rows={5} value={brief} onChange={e=>setBrief(e.target.value)} placeholder="مخاطبان، هدف ارائه، نکاتی که حتماً باید در اسلایدها بیاید..."/></label>
        <div className="presentation-upload"><div><b>تصاویر ارائه</b><small>حداکثر ۸ تصویر، هر تصویر تا ۵ مگابایت</small></div><label className="presentation-upload-button">＋ افزودن تصاویر<input type="file" accept="image/*" multiple onChange={e=>{addImages(e.target.files);e.currentTarget.value="";}}/></label></div>
        {images.length>0&&<div className="presentation-images">{images.map((img,i)=><div key={i}><img src={img.dataUrl} alt={img.name}/><button type="button" onClick={()=>setImages(old=>old.filter((_,n)=>n!==i))} aria-label="حذف تصویر">×</button><small>{img.name}</small></div>)}</div>}
        <div className="presentation-footnote">تصاویر برای تحلیل محتوایی به سرویس هوش مصنوعی ارسال می‌شوند. از بارگذاری تصاویر محرمانه یا اطلاعات حساس خودداری کنید.</div>
        <button className="button neon-button presentation-primary" disabled={loading||!topic.trim()} onClick={createOutline}>{loading?"در حال تحلیل موضوع و تصاویر…":"تولید ساختار اولیه اسلایدها ←"}</button>
      </div>
      <aside className="panel presentation-aside"><span className="panel-eyebrow">SMART WORKFLOW</span><h2>اول محتوا، بعد طراحی</h2><p>هوش مصنوعی موضوع و تصاویر را بررسی می‌کند و یک پیش‌نویس قابل ویرایش می‌سازد. هیچ اسلایدی بدون تأیید شما وارد فایل نهایی نمی‌شود.</p><div className="presentation-feature"><b>انتخاب هوشمند سبک</b><small>رسمی، مدیریتی، آموزشی، تصویری یا مدرن متناسب با موضوع</small></div><div className="presentation-feature"><b>بازبینی کامل</b><small>امکان اصلاح عنوان و متن تک‌تک اسلایدها پیش از خروجی</small></div><div className="presentation-feature"><b>فایل استاندارد PPTX</b><small>قابل بازکردن و ویرایش در PowerPoint و نرم‌افزارهای سازگار</small></div></aside>
    </section> : <section className="panel presentation-review">
      <div className="panel-title"><div><span className="panel-eyebrow">STEP 02 · REVIEW</span><h2>بازبینی محتوای ارائه</h2><small>پیش‌نویس را اصلاح کنید؛ سپس فایل نهایی را بسازید.</small></div><button className="small-btn" onClick={()=>setStage("input")}>بازگشت به اطلاعات</button></div>
      <label className="presentation-title-field">عنوان ارائه<input value={deckTitle} onChange={e=>setDeckTitle(e.target.value)}/></label>
      <div className="presentation-slide-list">{slides.map((slide,i)=><article className="presentation-slide-editor" key={i}>
        <div className="presentation-slide-head"><b>اسلاید {String(i+1).padStart(2,"0")}</b><button className="small-btn red-btn" onClick={()=>setSlides(old=>old.filter((_,n)=>n!==i))}>حذف اسلاید</button></div>
        <label>عنوان اسلاید<input value={slide.title} onChange={e=>updateSlide(i,{title:e.target.value})}/></label>
        <label>متن و نکات اسلاید<textarea rows={Math.min(7,Math.max(3,slide.bullets.length))} value={slide.bullets.join("\n")} onChange={e=>updateSlide(i,{bullets:e.target.value.split("\n").filter(Boolean)})}/></label>
        <label>تصویر مرتبط<select value={slide.imageIndex ?? ""} onChange={e=>updateSlide(i,{imageIndex:e.target.value===""?null:Number(e.target.value)})}><option value="">بدون تصویر</option>{images.map((img,n)=><option value={n} key={n}>{img.name}</option>)}</select></label>
        {slide.notes&&<small className="presentation-notes">یادداشت ارائه‌دهنده: {slide.notes}</small>}
      </article>)}</div>
      <div className="presentation-review-actions"><button className="button ghost-button" onClick={()=>setSlides(old=>[...old,{title:"اسلاید جدید",bullets:["نکته اول","نکته دوم"]}])}>＋ افزودن اسلاید</button><button className="button neon-button" disabled={!slides.length||exporting} onClick={exportPptx}>{exporting?"در حال ساخت فایل…":"ساخت و دانلود پاورپوینت PPTX"}</button></div>
    </section>}
  </main></AppShell>;
}
