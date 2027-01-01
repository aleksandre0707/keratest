import { describe, expect, it } from "vitest";
import {
  isMailable,
  mailLocale,
  orderPlacedEmail,
  orderStatusEmail,
  type EmailOrder,
} from "./order-email";

const order = (over: Partial<EmailOrder> = {}): EmailOrder => ({
  number: "K-1001",
  status: "awaiting_payment",
  payment: "საბანკო გადარიცხვა",
  invoiceNo: "INV-261222-1001",
  customerName: "ნინო",
  subtotal: 2598,
  discount: 100,
  deliveryFee: 0,
  total: 2498,
  items: [{ name: "Beko X", qty: 2, price: 1299 }],
  ...over,
});

describe("orderPlacedEmail", () => {
  const mail = orderPlacedEmail(order(), "https://kera.ge/");

  it("names the order in the subject and lists what was bought", () => {
    expect(mail.subject).toBe("შეკვეთა K-1001 მიღებულია");
    expect(mail.text).toContain("• Beko X — 2 × 1 299 ₾ = 2 598 ₾");
    expect(mail.text).toContain("ფასდაკლება: −100 ₾");
    expect(mail.text).toContain("მიწოდება: უფასო");
    expect(mail.text).toContain("სულ: 2 498 ₾");
    expect(mail.html).toContain("Beko X · 2 × 1 299 ₾");
  });

  it("tells a bank-transfer buyer how to pay and where the invoice is", () => {
    expect(mail.text).toContain("ინვოისი: № INV-261222-1001");
    expect(mail.text).toContain("დანიშნულებაში მიუთითეთ ინვოისის ნომერი");
    expect(mail.text).toContain("ინვოისის დასაბეჭდად გახსენით https://kera.ge/track");
    expect(mail.html).toContain('href="https://kera.ge/track"');
  });

  it("says something else to an instalment buyer", () => {
    const other = orderPlacedEmail(
      order({ status: "new", payment: "განვადება — თიბისი", invoiceNo: null, discount: 0 }),
      "https://kera.ge",
    );
    expect(other.text).toContain("ოპერატორი დაგიკავშირდებათ");
    expect(other.text).not.toContain("ინვოის");
    expect(other.text).not.toContain("ფასდაკლება");
  });

  it("never puts what the customer typed into the page as markup", () => {
    const hostile = orderPlacedEmail(
      order({
        customerName: '<img src=x onerror="alert(1)">',
        items: [{ name: "</td><script>x</script>", qty: 1, price: 1 }],
      }),
      "https://kera.ge",
    );
    expect(hostile.html).not.toContain("<img");
    expect(hostile.html).not.toContain("<script>");
    expect(hostile.html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  });
});

describe("orderStatusEmail", () => {
  it("says the new status and what happens next, without the item list", () => {
    const mail = orderStatusEmail(order({ status: "shipped" }), "https://kera.ge");
    expect(mail.subject).toBe("შეკვეთა K-1001: გზაშია");
    expect(mail.text).toContain("კურიერი დაგიკავშირდებათ");
    expect(mail.text).toContain("სტატუსი: გზაშია");
    expect(mail.text).not.toContain("Beko X");
    expect(mail.text).toContain("სულ: 2 498 ₾");
  });

  it("copes with a status it has no words for", () => {
    const mail = orderStatusEmail(order({ status: "on_hold" }), "https://kera.ge");
    expect(mail.subject).toBe("შეკვეთა K-1001: on_hold");
    expect(mail.text).not.toContain("undefined");
  });
});

describe("isMailable", () => {
  it("accepts one plain address only", () => {
    expect(isMailable("nino@example.com")).toBe(true);
    for (const bad of ["", "nino", "a@b", "a@b.c, d@e.f", "a@b.c\nBcc: x@y.z", "<a@b.c>"]) {
      expect(isMailable(bad), bad).toBe(false);
    }
  });
});

describe("e-mails in English", () => {
  it("writes the whole message in the order's language", () => {
    const mail = orderPlacedEmail(order(), "https://kera.ge/", "en");
    expect(mail.subject).toBe("Order K-1001 received");
    expect(mail.text).toContain("Hello, ");
    expect(mail.text).toContain("Status: Awaiting payment");
    expect(mail.text).toContain("Payment: Bank transfer");
    expect(mail.text).toContain("https://kera.ge/en/track");
    expect(mail.html).toContain('<html lang="en">');
    expect(mail.html).toContain("View order");
    // Nothing of the Georgian wording is left around the customer's own data.
    expect(mail.subject + mail.text.replace(/ნინო[^\n!]*/g, "")).not.toMatch(/[\u10D0-\u10FF]/);
  });

  it("names the new status in English", () => {
    const mail = orderStatusEmail(order({ status: "shipped" }), "https://kera.ge", "en");
    expect(mail.subject).toBe("Order K-1001: on its way");
    expect(mail.text).toContain("The courier will call you");
  });

  it("reads an unknown stored language as Georgian", () => {
    expect(mailLocale("en")).toBe("en");
    expect(mailLocale("de")).toBe("ka");
    expect(mailLocale(null)).toBe("ka");
  });
});
