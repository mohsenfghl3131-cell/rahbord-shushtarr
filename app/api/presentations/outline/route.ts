import { NextResponse } from "next/server";
import { getCurrentContext } from "@/lib/auth";

export const runtime = "edge";

export async function POST(request: Request) {
  const ctx = await getCurrentContext();
  if (!ctx) return NextResponse.json({ message: "برای استفاده از این بخش ابتدا وارد سامانه شوید." }, { status: 401 });
  if (!ctx.profile?.is_active) return NextResponse.json({ message: "دسترسی حساب کاربری فعال نیست." }, { status: 403 });

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ message: "اتصال هوش مصنوعی هنوز پیکربندی نشده است. مدیر سامانه باید کلید OPENAI_API_KEY را در تنظیمات Secrets پروژه Cloudflare ثبت کند." }, { status: 503 });

  try {
    const body = await request.json() as { topic?: string; brief?: string; images?: string[] };
    const topic = String(body.topic || "").trim().slice(0, 500);
    const brief = String(body.brief || "").trim().slice(0, 6000);
    const images = Array.isArray(body.images) ? body.images.slice(0, 8) : [];
    if (!topic) return NextResponse.json({ message: "موضوع ارائه الزامی است." }, { status: 400 });
    if (images.some(x => typeof x !== "string" || !/^data:image\/(png|jpeg|jpg|webp);base64,/.test(x) || x.length > 7_200_000)) {
      return NextResponse.json({ message: "یکی از تصاویر معتبر نیست یا حجم آن بیش از حد مجاز است." }, { status: 400 });
    }

    const content: any[] = [{ type: "input_text", text: [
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
    ].join("\n") }];
    for (const image of images) content.push({ type: "input_image", image_url: image, detail: "high" });

    const aiResponse = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
        input: [{ role: "user", content }],
        text: { format: { type: "json_object" } },
        max_output_tokens: 3500
      })
    });
    const result: any = await aiResponse.json();
    if (!aiResponse.ok) {
      return NextResponse.json({ message: aiResponse.status === 401 ? "کلید اتصال هوش مصنوعی معتبر نیست." : "سرویس هوش مصنوعی پاسخ مناسبی نداد. تنظیمات اتصال را بررسی کنید." }, { status: 502 });
    }
    const raw = result.output_text || result.output?.flatMap((x: any) => x.content || []).find((x: any) => x.type === "output_text")?.text;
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
