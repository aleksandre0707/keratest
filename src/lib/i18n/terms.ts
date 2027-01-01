import { DEFAULT_LOCALE, type Locale } from "./locale";

// Catalogue words that are stored in Georgian (products.sub, note, warranty)
// and shown in English on the English site. The Georgian value stays the key
// everywhere: in the database, in `?sub=` filters and in comparisons. A word
// that is not listed here is shown as it was entered.

const SUBS_EN: Record<string, string> = {
  მაცივარი: "Refrigerator",
  "სარეცხი მანქანა": "Washing machine",
  გაზქურა: "Cooker",
  "ელ. გამათბობელი": "Electric heater",
  "ჭურჭლის სარეცხი": "Dishwasher",
  კონდიციონერი: "Air conditioner",
  მიკროტალღური: "Microwave",
  "ზედა პანელი": "Hob",
  მტვერსასრუტი: "Vacuum cleaner",
  "გაზის გამათბობელი": "Gas heater",
  "წვრილი ტექნიკა": "Small appliances",
  გამწოვი: "Cooker hood",
  ღუმელი: "Oven",
  საშრობი: "Dryer",
  საყინულე: "Freezer",
  ტელევიზორი: "TV",
  "წყლის გამაცხელებელი": "Water heater",
  "სარეცხი-საშრობი": "Washer-dryer",
  "გათბობის ქვაბი": "Heating boiler",
  "წყლის დისპენსერი": "Water dispenser",
};

/** A product type (sub-category) in the given language. */
export function subName(sub: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE) return sub;
  return SUBS_EN[sub] ?? sub;
}

// Short notes are a few facts joined by " · ". Each fact is translated on its
// own: first whole phrases, then patterns with a number.
const NOTE_PHRASES_EN: Record<string, string> = {
  კერამიკული: "Ceramic",
  "კერამიკული კოშკი": "Ceramic tower",
  ინვერტორი: "Inverter",
  კომპლექტი: "Set",
  ჩასაშენებელი: "Built-in",
  "ცალკე მდგომი": "Freestanding",
  ინდუქციური: "Induction",
  "მშრალი ყინვა": "No Frost",
  "ქვედა საყინულით": "Bottom freezer",
  "ზედა საყინულით": "Top freezer",
  საყინულე: "Freezer",
  ბლენდერი: "Blender",
  მიქსერი: "Mixer",
  კონვექტორი: "Convector",
  "ელექტრო ჯეზვე": "Electric coffee pot",
  "ელექტრო ჩაიდანი": "Electric kettle",
  "გაზის ღუმელი": "Gas oven",
  "ელ. ღუმელი": "Electric oven",
  თეთრი: "White",
  შავი: "Black",
  ბეჟი: "Beige",
  ნაცრისფერი: "Grey",
  ვერცხლისფერი: "Silver",
};

const NOTE_PATTERNS_EN: [RegExp, string][] = [
  [/^(\d+) ბრუნი$/, "$1 rpm"],
  [/^(\d+(?:[.,]\d+)?) კგ$/, "$1 kg"],
  [/^(\d+(?:[.,]\d+)?\/\d+(?:[.,]\d+)?) კგ$/, "$1 kg"],
  [/^(\d+(?:[.,]\d+)?) ლ$/, "$1 L"],
  [/^(\d+(?:[.,]\d+)?) ვტ$/, "$1 W"],
  [/^(\d+(?:[.,]\d+)?) სმ$/, "$1 cm"],
  [/^(\d+(?:[–-]\d+)?) მ²$/, "$1 m²"],
  [/^(\d+) გაზი$/, "$1 gas burners"],
  [/^(\d+) ელექტრო$/, "$1 electric zones"],
];

function noteFact(fact: string): string {
  const phrase = NOTE_PHRASES_EN[fact];
  if (phrase) return phrase;
  for (const [pattern, replacement] of NOTE_PATTERNS_EN) {
    if (pattern.test(fact)) return fact.replace(pattern, replacement);
  }
  return fact;
}

/** A product's short note in the given language. */
export function noteText(note: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE || !note) return note;
  return note
    .split(" · ")
    .map((fact) => noteFact(fact.trim()))
    .join(" · ");
}

/** "2 წელი" → "2 years"; anything in another form is shown as entered. */
export function warrantyText(warranty: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE || !warranty) return warranty;
  const years = /^(\d+) წელი$/.exec(warranty.trim());
  if (years) return `${years[1]} ${years[1] === "1" ? "year" : "years"}`;
  const months = /^(\d+) თვე$/.exec(warranty.trim());
  if (months) return `${months[1]} ${months[1] === "1" ? "month" : "months"}`;
  return warranty;
}

// ---- messages the database raises on purpose (place_order, redeem_offer, check_promo) ----

const DB_PHRASES_EN: Record<string, string> = {
  "პრომო-კოდი არ მოქმედებს": "This promo code is not valid",
  "პრომო-კოდის ვადა გავიდა": "This promo code has expired",
  "პრომო-კოდი ამოიწურა": "This promo code has been used up",
  "სახელი აუცილებელია": "A name is required",
  "ტელეფონი არასწორია": "The phone number is not valid",
  "აირჩიე გადახდის ფორმა": "Choose a payment method",
  "კალათა ცარიელია": "The cart is empty",
  "კალათაში ძალიან ბევრი პოზიციაა": "There are too many items in the cart",
  "შეთავაზება ვერ მოიძებნა": "The offer was not found",
  "ამ შეთავაზებით შეკვეთა უკვე გაფორმდა": "An order has already been placed with this offer",
  "შეთავაზება გაუქმებულია": "This offer was cancelled",
  "შეთავაზების ვადა გავიდა": "This offer has expired",
};

const DB_PATTERNS_EN: [RegExp, string][] = [
  [/^პრომო-კოდი მოქმედებს (.+) ₾-დან$/, "This promo code applies to orders from $1 ₾"],
  [/^პროდუქტი აღარ არის ხელმისაწვდომი \((.+)\)$/, "A product is no longer available ($1)"],
  [/^(.+) ამოიწურა$/, "$1 is sold out"],
];

/**
 * A message written for the customer by a database function, in the page's
 * language. The functions answer in Georgian; a message this table does not
 * know is shown as it came rather than hidden.
 */
export function dbMessage(message: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE) return message;
  const text = message.trim();
  const phrase = DB_PHRASES_EN[text];
  if (phrase) return phrase;
  for (const [pattern, replacement] of DB_PATTERNS_EN) {
    if (pattern.test(text)) return text.replace(pattern, replacement);
  }
  return message;
}
