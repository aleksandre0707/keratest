import { go, absUrl } from "../nav.js";
import { sb, errText } from "../supabase.js";
import { $, esc, validPhone } from "../ui.js";
import { app, loadProfile, updateNav } from "../main.js";

const shell = (title, inner, foot = "") => `<section class="page"><div class="narrow panel">
  <h1 style="font-size:32px">${title}</h1>${inner}${foot ? `<div class="muted" style="font-size:14px">${foot}</div>` : ""}</div></section>`;

export function renderAuth(mode) {
  const app_ = $("app");
  if (app.session && (mode === "login" || mode === "register")) { go("/account", true); return; }

  if (mode === "login") {
    app_.innerHTML = shell("შესვლა", `<form class="stack" id="f" novalidate>
      <label>ელ. ფოსტა<input id="em" type="email" autocomplete="email" required></label>
      <label>პაროლი<input id="pw" type="password" autocomplete="current-password" required></label>
      <div class="err" id="err"></div>
      <button class="primary" type="submit" id="btn">შესვლა</button></form>`,
      `<a class="linkbtn" href="#/forgot">დაგავიწყდა პაროლი?</a> · ანგარიში არ გაქვს? <a class="linkbtn" href="#/register">დარეგისტრირდი</a>`);
    $("f").onsubmit = async (e) => {
      e.preventDefault(); const btn = $("btn"); btn.disabled = true; $("err").textContent = "";
      const { error } = await sb.auth.signInWithPassword({ email: $("em").value.trim(), password: $("pw").value });
      btn.disabled = false;
      if (error) return ($("err").textContent = errText(error));
      const { data } = await sb.auth.getSession(); app.session = data.session; await loadProfile(); updateNav();
      go(app.profile?.is_admin ? "/admin" : "/account");
    };
    return;
  }

  if (mode === "register") {
    app_.innerHTML = shell("რეგისტრაცია", `<p class="muted" style="margin:0">ანგარიშით ნახავ შეკვეთების ისტორიას, სტატუსებს და ინვოისებს, ხოლო შეკვეთისას მონაცემები ავტომატურად შეივსება.</p>
      <form class="stack" id="f" novalidate>
      <label>სახელი და გვარი<input id="nm" autocomplete="name"></label>
      <label>ტელეფონი<input id="ph" type="tel" autocomplete="tel" placeholder="5XX XX XX XX"></label>
      <label>ელ. ფოსტა<input id="em" type="email" autocomplete="email"></label>
      <label>პაროლი (მინიმუმ 6 სიმბოლო)<input id="pw" type="password" autocomplete="new-password"></label>
      <div class="err" id="err"></div>
      <button class="primary" type="submit" id="btn">ანგარიშის შექმნა</button></form>`,
      `უკვე გაქვს ანგარიში? <a class="linkbtn" href="#/login">შედი</a>`);
    $("f").onsubmit = async (e) => {
      e.preventDefault(); const err = $("err"); err.textContent = "";
      const nm = $("nm").value.trim(), ph = $("ph").value.trim(), em = $("em").value.trim(), pw = $("pw").value;
      if (!nm) return (err.textContent = "ჩაწერე სახელი.");
      if (!validPhone(ph)) return (err.textContent = "ჩაწერე ტელეფონის ნომერი (9 ციფრი).");
      if (!/^\S+@\S+\.\S+$/.test(em)) return (err.textContent = "ჩაწერე სწორი ელ. ფოსტა.");
      if (pw.length < 6) return (err.textContent = "პაროლი მინიმუმ 6 სიმბოლო უნდა იყოს.");
      const btn = $("btn"); btn.disabled = true;
      const { data, error } = await sb.auth.signUp({ email: em, password: pw,
        options: { data: { full_name: nm, phone: ph }, emailRedirectTo: absUrl("/account") } });
      btn.disabled = false;
      if (error) return (err.textContent = errText(error));
      if (data.session) { app.session = data.session; await loadProfile(); updateNav(); go("/account"); return; }
      app_.innerHTML = shell("შეამოწმე ელ. ფოსტა", `<p>${esc(em)}-ზე გამოგიგზავნეთ დადასტურების ბმული. დააჭირე მას და ანგარიში გააქტიურდება.</p>`,
        `<a class="linkbtn" href="#/login">შესვლის გვერდზე დაბრუნება</a>`);
    };
    return;
  }

  if (mode === "forgot") {
    app_.innerHTML = shell("პაროლის აღდგენა", `<form class="stack" id="f" novalidate>
      <label>ელ. ფოსტა<input id="em" type="email" autocomplete="email"></label>
      <div class="err" id="err"></div><button class="primary" type="submit" id="btn">აღდგენის ბმულის გაგზავნა</button></form>`,
      `<a class="linkbtn" href="#/login">უკან შესვლაზე</a>`);
    $("f").onsubmit = async (e) => {
      e.preventDefault(); const btn = $("btn"); btn.disabled = true;
      const { error } = await sb.auth.resetPasswordForEmail($("em").value.trim(), { redirectTo: absUrl("/reset") });
      btn.disabled = false;
      if (error) return ($("err").textContent = errText(error));
      app_.innerHTML = shell("ბმული გაიგზავნა", `<p>თუ ეს ელ. ფოსტა რეგისტრირებულია, წერილში იპოვი პაროლის შეცვლის ბმულს.</p>`);
    };
    return;
  }

  if (mode === "reset") {
    if (!app.session) { app_.innerHTML = shell("ბმული ვადაგასულია", `<p>პაროლის შეცვლის ბმული აღარ მოქმედებს. მოითხოვე ახალი.</p>`, `<a class="linkbtn" href="#/forgot">ახალი ბმული</a>`); return; }
    app_.innerHTML = shell("ახალი პაროლი", `<form class="stack" id="f" novalidate>
      <label>ახალი პაროლი (მინიმუმ 6 სიმბოლო)<input id="pw" type="password" autocomplete="new-password"></label>
      <div class="err" id="err"></div><button class="primary" type="submit" id="btn">შენახვა</button></form>`);
    $("f").onsubmit = async (e) => {
      e.preventDefault(); const pw = $("pw").value;
      if (pw.length < 6) return ($("err").textContent = "პაროლი მინიმუმ 6 სიმბოლო უნდა იყოს.");
      const { error } = await sb.auth.updateUser({ password: pw });
      if (error) return ($("err").textContent = errText(error));
      go("/account");
    };
  }
}
