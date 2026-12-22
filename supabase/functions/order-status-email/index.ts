// Supabase Edge Function: მყიდველს ელ. წერილი შეკვეთის სტატუსის შეცვლისას (და ახალ შეკვეთაზე).
// გამოძახება: Database Webhook → ცხრილი orders → INSERT, UPDATE → ეს ფუნქცია.
// საიდუმლოები (Supabase → Edge Functions → Secrets):
//   RESEND_API_KEY   — resend.com-ის გასაღები
//   FROM_EMAIL       — მაგ.: "კერა <orders@kera.ge>" (დომენი დადასტურებული უნდა იყოს Resend-ში)
//   WEBHOOK_SECRET   — ნებისმიერი გრძელი ტექსტი; იგივე ჩაწერე webhook-ის header-ში x-webhook-secret
//   SITE_URL         — მაგ.: https://kera.ge
const STATUS: Record<string, string> = {
  new: "მიღებულია", awaiting_payment: "ელოდება გადახდას", paid: "გადახდილია",
  shipped: "გზაშია", delivered: "მიტანილია", cancelled: "გაუქმებულია",
};
const NOTE: Record<string, string> = {
  awaiting_payment: "ჩარიცხე თანხა ინვოისის მიხედვით — დანიშნულებაში მიუთითე ინვოისის ნომერი. შეკვეთა გაიგზავნება ჩარიცხვის შემდეგ.",
  paid: "თანხა მივიღეთ. შეკვეთას ვამზადებთ გასაგზავნად.",
  shipped: "შეკვეთა გზაშია — კურიერი დაგიკავშირდება.",
  delivered: "მადლობა შენაძენისთვის! თუ რამე კითხვა გაქვს, მოგვწერე.",
  cancelled: "შეკვეთა გაუქმდა. თუ ეს შეცდომაა, დაგვიკავშირდი.",
};
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const gel = (n: unknown) => Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 2 }).replace(/,/g, " ") + " ₾";

Deno.serve(async (req) => {
  if (req.headers.get("x-webhook-secret") !== Deno.env.get("WEBHOOK_SECRET")) return new Response("forbidden", { status: 403 });
  const { type, record: o, old_record: old } = await req.json();
  if (!o?.email) return new Response("no email");
  // ახალი შეკვეთა: წერილი იგზავნება, როცა ჯამი ჩაიწერება (place_order ჯერ ქმნის, მერე ავსებს ჯამს)
  // (შეთავაზების ლინკით შეკვეთა ჯამით იქმნება — INSERT)
  const isNew = (type === "INSERT" && Number(o.total) > 0) || (type === "UPDATE" && old && Number(old.total) === 0 && Number(o.total) > 0);
  const changed = type === "UPDATE" && old && old.status !== o.status;
  if (!isNew && !changed) return new Response("skip");

  const site = (Deno.env.get("SITE_URL") || "").replace(/\/$/, "");
  const st = STATUS[o.status] || o.status;
  const subject = isNew ? `შეკვეთა ${o.number} მიღებულია` : `შეკვეთა ${o.number}: ${st}`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#14202b;line-height:1.5">
    <h2 style="margin:0 0 8px">${esc(subject)}</h2>
    <p>გამარჯობა, ${esc(o.customer_name)}!</p>
    <p>შეკვეთის სტატუსი: <b>${esc(st)}</b></p>
    ${NOTE[o.status] ? `<p>${esc(NOTE[o.status])}</p>` : ""}
    <p>ჯამი: <b>${gel(o.total)}</b>${Number(o.delivery_fee) ? ` (მ.შ. მიწოდება ${gel(o.delivery_fee)})` : ""} · გადახდა: ${esc(o.payment)}${o.invoice_no ? ` · ინვოისი № ${esc(o.invoice_no)}` : ""}</p>
    ${site ? `<p><a href="${site}/track" style="color:#1d4fd6">შეკვეთის სტატუსის ნახვა</a> (ნომერი ${esc(o.number)} და შენი ტელეფონი)</p>` : ""}
    <p style="color:#5d6b78;font-size:13px">კერა — საოჯახო ტექნიკა</p></div>`;

  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: Deno.env.get("FROM_EMAIL"), to: [o.email], subject, html }),
  });
  return new Response(r.ok ? "sent" : await r.text(), { status: r.ok ? 200 : 502 });
});
