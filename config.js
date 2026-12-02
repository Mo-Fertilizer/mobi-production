/*  إعدادات الاتصال بقاعدة البيانات (Supabase)
    ------------------------------------------------------------
    اتركها فارغة ليعمل الموقع في "الوضع التجريبي" (البيانات محفوظة في هذا المتصفح فقط).
    بعد إنشاء مشروع Supabase وتشغيل ملفات sql/ ضع هنا:
      - SUPABASE_URL  : من Project Settings → API → Project URL
      - SUPABASE_KEY  : من Project Settings → API → anon / publishable key
    هذا المفتاح عام ومسموح وضعه في الموقع؛ الحماية تتم بقواعد RLS في ملف sql/01_schema.sql
*/
window.PF_CONFIG = {
  SUPABASE_URL: "https://ybbtvsegwueiwtngbnfe.supabase.co",
  SUPABASE_KEY: "sb_publishable_l20gCQq3_RR_3yJDeXMRHA_rheN3U8a"
};
