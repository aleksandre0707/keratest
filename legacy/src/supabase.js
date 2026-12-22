import { createClient } from "@supabase/supabase-js";
import { createDemoClient } from "./demo.js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

// დემო რეჟიმი (VITE_DEMO=1): ბაზა ბრაუზერში, სერვერის გარეშე — მხოლოდ გადახედვისთვის
export const DEMO = import.meta.env.VITE_DEMO === "1";
export const configured = DEMO || Boolean(url && key);
export const sb = DEMO ? createDemoClient()
  : configured ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } }) : null;

// Supabase-ის შეცდომის ტექსტი მყიდველისთვის გასაგები ფორმით
export function errText(e) {
  const m = (e && (e.message || e.error_description)) || "";
  if (/Invalid login credentials/i.test(m)) return "ელ. ფოსტა ან პაროლი არასწორია.";
  if (/Email not confirmed/i.test(m)) return "დაადასტურე ელ. ფოსტა — ბმული წერილში გამოგიგზავნეთ.";
  if (/already registered/i.test(m)) return "ამ ელ. ფოსტით ანგარიში უკვე არსებობს. შედი ან აღადგინე პაროლი.";
  if (/Password should be at least/i.test(m)) return "პაროლი მინიმუმ 6 სიმბოლო უნდა იყოს.";
  if (/rate limit/i.test(m)) return "ძალიან ბევრი მცდელობაა. სცადე რამდენიმე წუთში.";
  if (/Failed to fetch|NetworkError/i.test(m)) return "ინტერნეტთან კავშირი ვერ მოხერხდა. სცადე თავიდან.";
  return m || "რაღაც შეცდომა მოხდა. სცადე თავიდან.";
}
