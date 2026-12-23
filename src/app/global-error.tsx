"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/report-error";

// Shown when the root layout itself fails, so it brings its own document and
// styles: nothing of the site's layout or stylesheet can be relied on here.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    reportError(error);
  }, [error]);

  return (
    <html lang="ka">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: 24,
          fontFamily: "system-ui, sans-serif",
          color: "#141a24",
          background: "#ffffff",
          textAlign: "center",
        }}
      >
        <title>შეცდომა — კერა</title>
        <main>
          <h1 style={{ fontSize: 26, margin: "0 0 12px" }}>საიტი დროებით ვერ იტვირთება</h1>
          <p style={{ margin: "0 0 20px", color: "#4b5563" }}>
            სცადეთ გვერდის განახლება. თუ პრობლემა გრძელდება, დაგვირეკეთ:{" "}
            <a href="tel:+995598079696" style={{ color: "#1d4fd6", fontWeight: 600 }}>
              +995 598 07 96 96
            </a>
          </p>
          {/* A full reload: the layout that failed has to be fetched again. */}
          <a
            href=""
            style={{
              display: "inline-block",
              padding: "12px 24px",
              borderRadius: 12,
              background: "#1d4fd6",
              color: "#ffffff",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            გვერდის განახლება
          </a>
        </main>
      </body>
    </html>
  );
}
