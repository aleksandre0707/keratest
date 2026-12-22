// ===== მაღაზიის პარამეტრები — შეცვალე შენი მონაცემებით =====
export const STORE = {
  name: "კერა",
  tagline: "საოჯახო ტექნიკა",
  phone: "+995 598 07 96 96",
  whatsapp: "995598079696",   // მხოლოდ ციფრები
  email: "kera@kera.ge",
  address: "",      // მაგ.: "თბილისი, ..."
  hours: "ორშ–შაბ 10:00–19:00",
  company: "",      // ინვოისისთვის: მაგ.: "შპს კერა"
  taxId: "",        // საიდენტიფიკაციო კოდი
  bank: "",         // მაგ.: "სს საქართველოს ბანკი"
  iban: ""          // მაგ.: "GE00BG0000000000000000"
};

// განვადების ღილაკები: პარტნიორობის შემდეგ ჩაწერე ბანკის მიერ მოცემული ლინკი
export const BANKS = [
  { name: "საქართველოს ბანკი", inst: "https://bankofgeorgia.ge", split: "https://bankofgeorgia.ge" },
  { name: "კრედო ბანკი",       inst: "https://credobank.ge" },
  { name: "თიბისი",            inst: "https://tbcbank.ge",       split: "https://tbcbank.ge" },
  { name: "კრისტალი",          inst: "https://crystal.ge" }
];

// სოციალური ქსელები (ცარიელი = არ ჩანს)
export const SOCIAL = { facebook: "", instagram: "", tiktok: "" };

// ანალიტიკა (მხოლოდ ნამდვილ საიტზე; ცარიელი = გამორთულია)
export const ANALYTICS = { googleId: "", metaPixelId: "" };   // მაგ.: "G-XXXXXXX", "1234567890"

// საიტის მისამართი (Google-ისთვის და გასაზიარებელი ლინკებისთვის)
export const SITE_URL = "https://kera.ge";

// განვადების კალკულატორი: ჩართე, როცა ბანკის პირობებს გაიგებ
export const INSTALLMENT = { enabled: false, months: [6, 12, 18, 24], monthlyRatePct: 0 };

export const STOCK = {
  in_stock: ["მარაგშია", "st-paid"],
  order:    ["შეკვეთით", "st-wait"],
  out:      ["ამოიწურა", "st-cancel"]
};

export const TRANSFER = "საბანკო გადარიცხვა";

export const CATS = [
  { id: "big",  name: "მსხვილი ტექნიკა",      icon: "fridge" },
  { id: "bi",   name: "ჩასაშენებელი",          icon: "hob" },
  { id: "home", name: "სამზარეულო და სახლი",  icon: "micro" },
  { id: "clim", name: "გათბობა / გაგრილება",  icon: "heat" }
];

export const ORDER_STATUS = {
  new:              ["ახალი", "st-new"],
  awaiting_payment: ["ელოდება გადახდას", "st-wait"],
  paid:             ["გადახდილი", "st-paid"],
  shipped:          ["გზაშია", "st-ship"],
  delivered:        ["მიტანილი", "st-done"],
  cancelled:        ["გაუქმებული", "st-cancel"]
};
