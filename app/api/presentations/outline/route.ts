import { NextResponse } from "next/server";
import { getCurrentContext } from "@/lib/auth";

export async function POST(request: Request) {
  const ctx = await getCurrentContext();
  if (!ctx) return NextResponse.json({ message: "برای استفاده از این بخش ابتدا وارد سامانه شوید." }, { status: 401 });
  if (!ctx.profile?.is_active) return NextResponse.json({ message: "دسترسی حساب کاربری فعال نیست." }, { status: 403 });

  // Gemini API free tier. Keep the key only in the Worker runtime secret.
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return NextResponse.json({ message: "اتصال رایگان هوش مصنوعی هنوز پیکربندی نشده است. مدیر سامانه باید کلید GEMINI_API_KEY را در Secrets سرویس Worker ثبت کند." }, { status: 503 });

  try {
    const body = await request.json() as { topic?: string; brief?: string; images?: string[] };
    const topic = String(body.topic || "").trim().slice(0, 500);
    const brief = String(body.brief || "").trim().slice(0, 6000);
    const images = Array.isArray(body.images) ? body.images.slice(0, 8) : [];
    if (!topic) return NextResponse.json({ message: "موضوع ارائه الزامی است." }, { status: 400 });
    if (images.some(x => typeof x !== "string" || !/^data:image\/(png|jpeg|jpg|webp);base64,/.test(x) || x.length > 7_200_000)) {
      return NextResponse.json({ message: "یکی از تصاویر معتبر نیست یا حجم آن بیش از حد مجاز است." }, { status: 400 });
    }

    const prompt = [
      "برای موضوع زیر یک طرح پاورپوینت فارسی و حرفه‌ای بساز.",
      "خروجی فقط JSON معتبر با کلیدهای title, theme, slides باشد.",
      "theme یکی از formal یا cinematic یا modern باشد و متناسب با موضوع انتخاب شود.",
      "بین 5 تا 10 اسلاید محتوایی بساز. اسلاید اول عنوان اصلی نیست چون جلد جداگانه ساخته می‌شود.",
      "هر اسلاید: title کوتاه، bullets شامل 2 تا 5 نکته دقیق و کوتاه، notes اختیاری، imageIndex صفرمبنا یا null.",
      "از ادعای ساختگی، آمار ناموجود و جزئیات حدسی پرهیز کن. اگر داده کافی نیست، آن را به شکل جای خالی یا درخواست تکمیل مشخص کن.",
      "برای تصاویر ارسالی، محتوای قابل مشاهده را توصیف کن و در صورت تناسب imageIndex را به همان تصویر اختصاص بده.",
      "متن‌ها فارسی روان، مناسب ارائه شفاهی، بدون تکرار و با تیترهای معنادار باشند.",
      "موضوع: " + topic,
      "توضیحات تکمیلی: " + (brief || "ارائه عمومی و حرفه‌ای")
    ].join("\n");

    const parts: any[] = [{ text: prompt }];
    for (const image of images) {
      const match = image.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/);
      if (match) parts.push({ inlineData: { mimeType: match[1] === "image/jpg" ? "image/jpeg" : match[1], data: match[2] } });
    }

    const aiResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent", {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: { responseMimeType: "application/json", maxOutputTokens: 3500, temperature: 0.65 }
      })
    });
    const result: any = await aiResponse.json();
    if (!aiResponse.ok) {
      const status = aiResponse.status;
      const message = status === 400 || status === 404
        ? "مدل یا درخواست هوش مصنوعی پذیرفته نشد. تنظیمات مدل را بررسی کنید."
        : status === 401 || status === 403
          ? "کلید Gemini معتبر نیست یا دسترسی API فعال نشده است."
          : status === 429
            ? "سهمیه رایگان هوش مصنوعی فعلاً تمام شده است. کمی بعد دوباره تلاش کنید."
            : "سرویس هوش مصنوعی پاسخ مناسبی نداد. بعداً دوباره تلاش کنید.";
      return NextResponse.json({ message }, { status: status === 429 ? 429 : 502 });
    }
    const raw = result.candidates?.[0]?.content?.parts?.map((x: any) => x.text || "").join("") || "";
    if (!raw) throw new Error("empty AI response");
    const parsed = JSON.parse(raw);
    const slides = Array.isArray(parsed.slides) ? parsed.slides.slice(0, 12).map((s: any) => ({
      title: String(s.title || "اسلاید").slice(0, 180),
      bullets: Array.isArray(s.bullets) ? s.bullets.slice(0, 6).map((b: any) => String(b).slice(0, 500)) : [],
      notes: String(s.notes || "").slice(0, 1200),
      imageIndex: Number.isInteger(s.imageIndex) && s.imageIndex >= 0 && s.imageIndex < images.length ? s.imageIndex : null
    })) : [];
    if (!slides.length) throw new Error("no slides");
    return NextResponse.json({ title: String(parsed.title || topic).slice(0, 180), theme: ["formal", "cinematic", "modern"].includes(parsed.theme) ? parsed.theme : "formal", slides });
  } catch {
    return NextResponse.json({ message: "ساخت پیش‌نویس با خطا روبه‌رو شد. دوباره تلاش کنید." }, { status: 500 });
  }
}
