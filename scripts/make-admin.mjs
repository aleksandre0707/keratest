// Gives a LOCAL account admin rights:  npm run db:make-admin -- you@example.com
// The account must already be registered on the local site. Works on the
// local Supabase stack only; on a hosted database do this in the SQL editor
// (see README), deliberately and by hand.
import { execFileSync } from "node:child_process";

const email = process.argv[2] ?? "";
if (!/^[^\s@']+@[^\s@']+\.[^\s@']+$/.test(email)) {
  console.error("Usage: npm run db:make-admin -- you@example.com");
  process.exit(1);
}

const sql = `update public.profiles set is_admin = true
  where id = (select id from auth.users where lower(email) = lower('${email}')) returning id;`;
const out = execFileSync(
  "docker",
  ["exec", "-i", "supabase_db_kera-shop", "psql", "-U", "postgres", "-d", "postgres", "-tA"],
  { input: sql, encoding: "utf8" },
);
if (/^[0-9a-f-]{36}$/m.test(out))
  console.log(
    `${email} is now an admin (local database). Opening /admin will ask to set up an authenticator app.`,
  );
else {
  console.error(`No local account with the e-mail ${email}. Register it on the site first.`);
  process.exit(1);
}
