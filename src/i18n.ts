import type { problem, Unit } from "./ledger";
import { count, money } from "./format";

export type Lang = "en" | "fil";
const storageKey = "bigasan-pos.language";

function stored(): Lang {
  try {
    return localStorage.getItem(storageKey) === "fil" ? "fil" : "en";
  } catch {
    return "en";
  }
}

let lang: Lang = typeof localStorage === "undefined" ? "en" : stored();

export const getLang = () => lang;

if (typeof document !== "undefined") document.documentElement.lang = lang;

export function setLang(next: Lang) {
  lang = next;
  try {
    localStorage.setItem(storageKey, next);
  } catch {
    // The app still switches language if the browser blocks saving preferences.
  }
  if (typeof document !== "undefined")
    document.documentElement.lang = next === "fil" ? "fil" : "en";
}

// Filipino labels for the main screens. Missing phrases stay in English.
const fil: Record<string, string> = {
  Home: "Home",
  "Sell Rice": "Magbenta",
  Stock: "Stock ng Bigas",
  Credit: "Utang",
  "Sales History": "Mga Benta",
  History: "Benta",
  Reports: "Ulat",
  Settings: "Settings",
  Sales: "Benta",
  "Store Overview": "Buod ng Tindahan",
  "Sales Today": "Benta Ngayon",
  "Cash Received Today": "Cash na Natanggap Ngayon",
  "Rice Remaining": "Natitirang Bigas",
  "Unpaid Credit": "Hindi Pa Bayad na Utang",
  sales: "benta",
  "{amount} profit on rice": "{amount} tubo sa bigas",
  "From sales and paid credit": "Mula sa benta at bayad sa utang",
  variety: "klase",
  varieties: "klase",
  low: "paubos",
  "{n} customer": "{n} customer",
  "{n} customers": "{n} customer",
  overdue: "lampas sa takdang araw",
  "Last 7 Days": "Nakaraang 7 Araw",
  "Recent Sales": "Mga Huling Benta",
  "View All": "Tingnan Lahat",
  "Rice Stock": "Stock ng Bigas",
  Manage: "Ayusin",
  "Low stock": "Paubos na",
  reorder: "umorder ng",
  sack: "sako",
  sacks: "sako",
  left: "natitira",
  "Out of stock": "Ubos na",
  "Add a rice variety in Stock to start selling.":
    "Magdagdag ng klase ng bigas sa Stock para makapagbenta.",
  "No active rice varieties": "Walang aktibong klase ng bigas",
  "Add or restore a variety in Stock.":
    "Magdagdag o ibalik ang klase sa Stock.",
  "Manage Stock": "Ayusin ang Stock",
  "Customer Credit": "Utang ng Customer",
  "Customers still owe you {amount}": "May utang pa sa iyo na {amount}",
  "{time} late": "huli ng {time}",
  "{time} left": "{time} pa",
  "Add Customer": "Magdagdag ng Customer",
  "Search customers": "Hanapin ang customer",
  "Record Payment": "Itala ang Bayad",
  "Fully paid": "Bayad na lahat",
  limit: "limit",
  Overdue: "Lampas na",
  "No matching customers.": "Walang tugmang customer.",
  "All Sales": "Lahat ng Benta",
  Today: "Ngayon",
  "Customer, rice or receipt no.": "Customer, bigas o resibo no.",
  From: "Mula",
  To: "Hanggang",
  Payment: "Bayad",
  All: "Lahat",
  Cash: "Cash",
  GCash: "GCash",
  Maya: "Maya",
  Cancelled: "Kinansela",
  receipts: "resibo",
  "Clear filters": "Alisin ang filter",
  Previous: "Nakaraan",
  Next: "Susunod",
  "No sales yet. Choose Sell Rice to start.":
    "Wala pang benta. Pindutin ang Magbenta.",
  "Owner PIN": "PIN ng May-ari",
  "Owner PIN on": "Naka-on ang PIN",
  "Fictional records only": "Pang-demo lang",
  "Demo Store": "Demo na Tindahan",
  "Enter the owner PIN to continue.": "Ilagay ang PIN ng may-ari para tumuloy.",
  "Wrong PIN. Try again.": "Mali ang PIN. Subukan ulit.",
  Unlock: "Buksan",
  "Restore demo data?": "Ibalik ang demo data?",
  "Cancel this sale?": "Kanselahin ang bentang ito?",
  "This restores the rice and reverses the sale amount. The receipt stays in history.":
    "Ibabalik ang bigas sa stock at babawiin ang halaga. Mananatili ang resibo sa listahan.",
  "Go Back": "Bumalik",
  "Restore Data": "Ibalik ang Data",
  "Yes, Cancel Sale": "Oo, Kanselahin",
  "Sale saved": "Naitala ang benta",
  "Payment recorded": "Naitala ang bayad",
  "Rice details saved": "Na-save ang detalye ng bigas",
  "Stock added": "Nadagdagan ang stock",
  "Rice variety added": "Naidagdag ang klase ng bigas",
  "Stock removed": "Nabawasan ang stock",
  "Variety archived": "Na-archive ang klase",
  "Variety restored": "Naibalik ang klase",
  "Sale cancelled · Stock restored": "Kinansela ang benta · Naibalik ang stock",
  "Sale undone · Stock restored": "Binawi ang benta · Naibalik ang stock",
  "Expense recorded": "Naitala ang gastos",
  "Day closed": "Naisara ang araw",
  "Customer saved": "Na-save ang customer",
  "Store details saved": "Na-save ang detalye ng tindahan",
  "Demo data restored": "Naibalik ang demo data",
  "Records recovered. Save a new recovery code in Settings.":
    "Naibalik ang records. Mag-save ng bagong recovery code sa Settings.",
  Saved: "Naka-save",
  "This device": "Sa device lang",
  Offline: "Offline",
  "Choose Rice": "Pumili ng Bigas",
  Unit: "Sukat",
  Quantity: "Dami",
  "Your Sale": "Iyong Benta",
  "Complete Sale": "Tapusin ang Benta",
  "Saving…": "Sine-save…",
  "Show Keypad": "Ipakita ang Keypad",
  "Hide Keypad": "Itago ang Keypad",
  "Add Another Rice": "Magdagdag ng Ibang Bigas",
  Back: "Bumalik",
  "Exact amount": "Eksaktong halaga",
  "Cash received": "Perang tinanggap",
  Kilo: "Kilo",
  Gantang: "Gantang",
  Sack: "Sako",
  Subtotal: "Subtotal",
  Total: "Kabuuan",
  Discount: "Discount",
  "Add discount": "Magdagdag ng discount",
  "Discount (₱, optional)": "Discount (₱, kung meron)",
  "reference no. (optional)": "reference no. (kung meron)",
  "Amount to receive": "Halagang tatanggapin",
  "Check the payment on the shop phone before completing.":
    "Tingnan muna ang bayad sa cellphone ng tindahan bago tapusin.",
  "Customer name": "Pangalan ng customer",
  "Choose existing customer": "Pumili ng dating customer",
  "Add new customer": "Bagong customer",
  "Down payment (optional)": "Paunang bayad (kung meron)",
  "Added to credit": "Idinagdag sa utang",
  "Current balance": "Kasalukuyang utang",
  "This sale goes over the limit.": "Lalampas ito sa limit.",
  Change: "Sukli",
  "Sale Receipt": "Resibo",
  "Cancelled Sale": "Kinanselang Benta",
  Wholesale: "Wholesale",
  Retail: "Retail",
  "Down payment": "Paunang bayad",
  Ref: "Ref",
  "Demo only · Not an official receipt":
    "Pang-demo lang · Hindi opisyal na resibo",
  Print: "I-print",
  Share: "Ibahagi",
  "Undo Sale": "Bawiin ang Benta",
  "New Sale": "Bagong Benta",
  "Cancel Sale": "Kanselahin ang Benta",
  "Receipt copied": "Nakopya ang resibo",
  "Could not share. Use Print instead.": "Hindi maibahagi. Gamitin ang Print.",
  "No phone saved": "Walang naka-save na numero",
  Limit: "Limit",
  "Pay within": "Bayaran sa loob ng",
  days: "araw",
  "Paid by": "Paraan ng bayad",
  Down: "Paunang bayad",
  "Edit Details": "Baguhin ang Detalye",
  "Print Statement": "I-print ang Statement",
  "Customer Details": "Detalye ng Customer",
  "Phone (optional)": "Cellphone (kung meron)",
  "Credit limit (₱)": "Limit ng utang (₱)",
  "No limit": "Walang limit",
  "Pay within (days)": "Bayaran sa loob ng (araw)",
  "Use whole numbers for days and pesos for the limit.":
    "Buong numero para sa araw at piso para sa limit.",
  "Save Changes": "I-save",
  "Add Expense": "Magdagdag ng Gastos",
  "Paid from the cash drawer today.": "Kinuha sa kaha ngayong araw.",
  Category: "Uri",
  "Amount (₱)": "Halaga (₱)",
  "Note (optional)": "Tala (kung meron)",
  "Enter an amount above zero, such as 150 or 150.50.":
    "Maglagay ng halagang higit sa zero, gaya ng 150 o 150.50.",
  "Save Expense": "I-save ang Gastos",
  Delivery: "Delivery",
  Labor: "Trabahador",
  Rent: "Upa",
  Utilities: "Kuryente at Tubig",
  Supplies: "Gamit",
  Other: "Iba pa",
  "Close Today": "Isara ang Araw",
  "Close Again": "Isara Ulit",
  "Count the cash drawer and compare it with the records.":
    "Bilangin ang pera sa kaha at ikumpara sa records.",
  "Starting cash (₱)": "Panimulang pera (₱)",
  "Cash sales, down payments and cash collections":
    "Cash na benta, paunang bayad at nasingil",
  "Expenses paid from the drawer": "Gastos mula sa kaha",
  "GCash and Maya (not in drawer)": "GCash at Maya (wala sa kaha)",
  "Expected in drawer": "Dapat nasa kaha",
  "Counted cash (₱)": "Nabilang na pera (₱)",
  "Drawer matches the records.": "Tugma ang kaha sa records.",
  "Short by": "Kulang ng",
  "Over by": "Sobra ng",
  "Save Closing": "I-save ang Pagsasara",
  "Supplier (optional)": "Supplier (kung meron)",
  "Total cost paid (₱, optional)": "Kabuuang bayad sa supplier (₱, kung meron)",
  "Cost per kilo becomes": "Magiging puhunan bawat kilo:",
  was: "dati",
  "Cost (₱/kg, optional)": "Puhunan (₱/kg, kung meron)",
  retail: "retail",
  wholesale: "wholesale",
  "The rice you have now cost you {amount}":
    "{amount} ang puhunan mo sa bigas na natitira",
  "without cost": "walang puhunan",
  Cost: "Puhunan",
  "No cost set": "Walang puhunan",
  "7 Days": "7 Araw",
  "30 Days": "30 Araw",
  "This Month": "Ngayong Buwan",
  "Profit on Rice": "Tubo sa Bigas",
  Expenses: "Gastos",
  "Left for You": "Natira sa Iyo",
  "sales without cost": "benta na walang puhunan",
  "Sales minus the cost of the rice": "Benta bawas puhunan sa bigas",
  "Profit on rice minus expenses": "Tubo sa bigas bawas gastos",
  "{n} expense": "{n} gastos",
  "{n} expenses": "{n} gastos",
  "Daily Sales": "Benta Kada Araw",
  Payments: "Mga Bayad",
  "Credit paid back by customers": "Utang na binayaran ng mga customer",
  "{share}% of sales were paid with {method}.":
    "{share}% ng benta ay binayaran sa {method}.",
  "{share}% of sales were on credit.": "{share}% ng benta ay utang.",
  "Cash, GCash and Maya include {amount} of down payments on credit.":
    "Kasama sa Cash, GCash at Maya ang {amount} na paunang bayad sa utang.",
  "Discounts given": "Mga discount",
  "Best Sellers": "Pinakamabenta",
  sold: "nabenta",
  Profit: "Tubo",
  "No sales in this range.": "Walang benta sa panahong ito.",
  "No expenses in this range.": "Walang gastos sa panahong ito.",
  "Day Closings": "Mga Pagsasara ng Araw",
  Expected: "Dapat",
  Counted: "Nabilang",
  Balanced: "Tugma",
  Short: "Kulang",
  Over: "Sobra",
  "No closings yet. Choose Close Today at the end of the day.":
    "Wala pang pagsasara. Pindutin ang Isara ang Araw sa dulo ng araw.",
  "Export to Excel": "I-export sa Excel",
  "Download CSV files that open in Excel or Google Sheets.":
    "Mag-download ng CSV na nabubuksan sa Excel o Google Sheets.",
  "Store Details": "Detalye ng Tindahan",
  "Shown on receipts and in the menu.": "Makikita sa resibo at menu.",
  "Store name": "Pangalan ng tindahan",
  Address: "Address",
  Phone: "Cellphone",
  "Receipt message": "Mensahe sa resibo",
  "Save Store Details": "I-save ang Detalye",
  Language: "Wika",
  "Prices & Sack Weights": "Presyo at Timbang ng Sako",
  "Manage each rice variety in Stock.":
    "Ayusin ang bawat klase ng bigas sa Stock.",
  "Online Copy": "Kopya Online",
  "Only changes saved online can be recovered.":
    "Ang naka-save online lang ang maibabalik.",
  "Records are saved on this device only.":
    "Sa device na ito lang naka-save ang records.",
  "Try Again": "Subukan Ulit",
  "Not an official receipt": "Hindi opisyal na resibo",
  "My Shop": "Aking Tindahan",
  "Enter the store name and all rice at once. This replaces the records that are here now.":
    "Ilagay ang pangalan ng tindahan at lahat ng bigas nang sabay. Papalitan nito ang mga talang narito ngayon.",
  "Erase All Records": "Burahin Lahat ng Tala",
  "The shop starts empty on every device. Save a backup file first if you may need the records.":
    "Magsisimulang walang laman ang tindahan sa bawat device. Mag-save muna ng backup file kung kakailanganin mo pa ang mga tala.",
  "The app starts empty. Save a backup file first if you may need the records.":
    "Magsisimulang walang laman ang app. Mag-save muna ng backup file kung kakailanganin mo pa ang mga tala.",
  "The shop stays online and on your other devices. This device starts empty again.":
    "Mananatili ang tindahan online at sa iba mong device. Magsisimulang walang laman ulit ang device na ito.",
  "Enter the shop's own rice and prices. You can change them later in Stock.":
    "Ilagay ang sariling bigas at presyo ng tindahan. Mababago mo pa ito sa Stock.",
  "All sales, customers and expenses that are here now are erased.":
    "Mabubura ang lahat ng benta, customer at gastos na narito ngayon.",
  "All records erased": "Nabura ang lahat ng tala",
  "Records encrypted": "Naka-encrypt ang mga tala",
  "Start your shop": "Simulan ang tindahan mo",
  "Enter your rice, prices and stock. Then you can sell.":
    "Ilagay ang bigas, presyo at stock mo. Pagkatapos, puwede ka nang magbenta.",
  "Use the shop of my other device": "Gamitin ang tindahan sa iba kong device",
  "Erase all records?": "Burahin lahat ng tala?",
  "All rice, sales, customers and expenses are erased on every device of this shop. This cannot be undone.":
    "Mabubura ang lahat ng bigas, benta, customer at gastos sa bawat device ng tindahang ito. Hindi na ito mababawi.",
  "All rice, sales, customers and expenses are erased on this device. This cannot be undone.":
    "Mabubura ang lahat ng bigas, benta, customer at gastos sa device na ito. Hindi na ito mababawi.",
  "Yes, Erase": "Oo, Burahin",
  "Restore Demo Data": "Ibalik ang Demo Data",
  "Use fictional names only. No real payments are processed.":
    "Gumamit lang ng kunwaring pangalan. Walang totoong bayad na pinoproseso.",
  "On. The PIN is needed to cancel sales, edit prices, remove stock, change settings and restore demo data.":
    "Naka-on. Kailangan ang PIN para magkansela ng benta, magbago ng presyo, magbawas ng stock, magbago ng settings at magbalik ng demo data.",
  "Off. Set a 4 to 6 digit PIN so staff cannot cancel sales or change prices.":
    "Naka-off. Maglagay ng 4 hanggang 6 na numerong PIN para hindi makapagkansela o makapagbago ng presyo ang tauhan.",
  "New PIN": "Bagong PIN",
  PIN: "PIN",
  "Repeat PIN": "Ulitin ang PIN",
  "The PINs do not match.": "Hindi magkatugma ang PIN.",
  "Change PIN": "Palitan ang PIN",
  "Turn On PIN": "I-on ang PIN",
  "Turn Off PIN": "I-off ang PIN",
  "en-US": "fil-PH",
  // Checkout
  "Quantity keypad": "Keypad ng dami",
  "Cash received keypad": "Keypad ng perang tinanggap",
  Done: "Tapos",
  Clear: "Burahin",
  "Decimal point": "Tuldok",
  Backspace: "Burahin ang huli",
  "Price type": "Uri ng presyo",
  "Rice variety": "Klase ng bigas",
  "Choose rice to see your total.": "Pumili ng bigas para makita ang kabuuan.",
  "{name} already exists. Choose the existing customer or add an initial for someone else.":
    "May {name} na. Piliin ang dating customer o magdagdag ng initial kung ibang tao.",
  Customer: "Customer",
  "Choose a customer": "Pumili ng customer",
  "Enter a valid peso amount, such as 500 or 500.50.":
    "Maglagay ng tamang halaga, gaya ng 500 o 500.50.",
  "Discard this order?": "Itapon ang order na ito?",
  "The rice and payment you entered will be cleared.":
    "Mabubura ang bigas at bayad na inilagay mo.",
  "Keep selling": "Ituloy ang benta",
  Discard: "Itapon",
  "Decrease quantity": "Bawasan ang dami",
  "Increase quantity": "Dagdagan ang dami",
  "Quick quantity": "Mabilis na dami",
  "Set quantity to {n}": "Gawing {n} ang dami",
  "Rice in this sale": "Bigas sa bentang ito",
  "Remove {name} from sale": "Alisin ang {name} sa benta",
  "Payment type": "Uri ng bayad",
  "Enter a name": "Ilagay ang pangalan",
  "Type or tap a quantity": "I-type o pindutin ang dami",
  "Confirm cash again": "Kumpirmahin ulit ang pera",
  "More needed": "Kulang pa",
  "Enter a quantity like 2.5 using a decimal point.":
    "Maglagay ng dami gaya ng 2.5, gamit ang tuldok.",
  "Choose rice for this quantity.": "Pumili ng bigas para sa dami na ito.",
  "Choose another rice variety.": "Pumili ng ibang klase ng bigas.",
  "Only {amount} of {name} available.": "{amount} na lang ang {name}.",
  "Check your rice and quantity.": "Tingnan ang bigas at dami.",
  "Enter the discount in pesos, such as 20 or 20.50.":
    "Ilagay ang discount sa piso, gaya ng 20 o 20.50.",
  "The discount must be less than the sale total.":
    "Dapat mas mababa ang discount sa kabuuan.",
  "Enter the down payment in pesos.": "Ilagay ang paunang bayad sa piso.",
  "A down payment must be less than the total. Use Cash instead.":
    "Dapat mas mababa ang paunang bayad sa kabuuan. Gamitin ang Cash.",
  "Could not save the sale. Try again.":
    "Hindi na-save ang benta. Subukan ulit.",
  "1 gantang = 2.25 kg": "1 gantang = 2.25 kg",
  "1 sack = {weight}": "1 sako = {weight}",
  "Wholesale prices": "Presyong wholesale",
  kilo: "kilo",
  gantang: "gantang",
  "Choose rice to start.": "Pumili ng bigas para magsimula.",
  "Enter the cash received.": "Ilagay ang perang tinanggap.",
  "Cash received is less than the total.":
    "Kulang ang perang tinanggap sa kabuuan.",
  "Choose or add a customer.": "Pumili o magdagdag ng customer.",
  "Fix the message above to continue.": "Ayusin ang nasa itaas para tumuloy.",
  "Keep the reference under 40 characters.":
    "Panatilihing wala pang 40 character ang reference.",
  // Receipt
  "{qty} · {weight} at {price}/kg": "{qty} · {weight} sa {price}/kg",
  "Sale saved · Receipt": "Naitala ang benta · Resibo",
  "Shows for 60 seconds after a sale. Later, an owner can cancel from Sales History.":
    "Lalabas ito nang 60 segundo pagkatapos ng benta. Pagkatapos, sa Mga Benta magkakansela ang may-ari.",
  // Dialog and header
  Close: "Isara",
  "Saved on this device": "Naka-save sa device na ito",
  "On this device · Cloud not set up": "Naka-save sa device na ito",
  "Offline · Saved on this device": "Offline · Naka-save sa device",
  "Online · All saved": "Online · Naka-save lahat",
  "Records changed · Review before saving":
    "May nagbago · Tingnan bago mag-save",
  "Records changed · Reopen this screen":
    "May nagbago · Buksan ulit ang screen",
  "Opening…": "Binubuksan…",
  "Saving online…": "Sine-save online…",
  "Search sales": "Hanapin ang benta",
  "{page} of {pages}": "{page} sa {pages}",
  "Has balance": "May balanse",
  "Last activity {date}": "Huling galaw {date}",
  Help: "Tulong",
  // Stock
  "Add Rice Variety": "Magdagdag ng Klase",
  Active: "Aktibo",
  Archived: "Naka-archive",
  Activity: "Galaw",
  "Find rice": "Hanapin ang bigas",
  "Clear search": "Burahin ang hinahanap",
  "No matching rice. Try a different name or clear the search.":
    "Walang tugmang bigas. Ibang pangalan o burahin ang hinahanap.",
  "Show More": "Ipakita Pa",
  "No archived varieties. You can archive a variety when its stock reaches zero.":
    "Walang naka-archive. Puwedeng i-archive ang klase kapag ubos na ang stock.",
  "No active varieties. Add a variety or restore one from Archived.":
    "Walang aktibong klase. Magdagdag o ibalik mula sa Naka-archive.",
  "{price}/kg retail": "{price}/kg retail",
  "{price}/kg wholesale": "{price}/kg wholesale",
  "{weight}/sack": "{weight}/sako",
  Restore: "Ibalik",
  "Add Stock": "Dagdag Stock",
  "Remove Stock": "Bawas Stock",
  Archive: "I-archive",
  Edit: "Baguhin",
  "Edit {name}": "Baguhin ang {name}",
  "To remove a variety from checkout, bring its stock to zero, then choose Archive.":
    "Para alisin ang klase sa bentahan, ubusin ang stock nito at pindutin ang I-archive.",
  "Opening stock": "Panimulang stock",
  Sale: "Benta",
  "Cancelled sale": "Kinanselang benta",
  "Unknown variety": "Hindi kilalang klase",
  "Owner view": "Para sa may-ari",
  "Cost and profit are hidden. Unlock with the owner PIN to see them.":
    "Nakatago ang puhunan at tubo. Gamitin ang PIN ng may-ari para makita.",
  "Show cost": "Ipakita ang puhunan",
  // Forms
  "Remove {weight}?": "Bawasan ng {weight}?",
  "{name} will go from {from} to {to}. This will not count as a sale.":
    "Ang {name} ay magiging {to} mula {from}. Hindi ito bilang benta.",
  "Reason · {reason}": "Dahilan · {reason}",
  "Confirm Removal": "Kumpirmahin ang Pagbawas",
  "{name} · {weight} on hand": "{name} · {weight} na stock",
  "1 {unit} = {weight}": "1 {unit} = {weight}",
  "Enter a positive quantity measured in whole grams.":
    "Maglagay ng positibong dami na buong gramo.",
  "Use digits and a decimal point, such as 1.25.":
    "Gumamit ng numero at tuldok, gaya ng 1.25.",
  "Stock to remove": "Stock na babawasin",
  "Stock to add": "Stock na idadagdag",
  "Stock after this change · {weight}": "Stock pagkatapos · {weight}",
  "Only {weight} available.": "{weight} na lang ang meron.",
  "e.g. Nueva Ecija Mill": "hal. Nueva Ecija Mill",
  "Enter the cost in pesos, such as 2600 or 2600.50.":
    "Ilagay ang puhunan sa piso, gaya ng 2600 o 2600.50.",
  Reason: "Dahilan",
  "e.g. Damaged sack": "hal. Sirang sako",
  "Enter a reason to continue.": "Maglagay ng dahilan para tumuloy.",
  "Enter a quantity to continue.": "Maglagay ng dami para tumuloy.",
  "Review Removal": "Suriin ang Pagbawas",
  "Adding…": "Idinadagdag…",
  "Edit Rice": "Baguhin ang Bigas",
  "Rice name": "Pangalan ng bigas",
  "Retail (₱/kg)": "Retail (₱/kg)",
  "Wholesale (₱/kg)": "Wholesale (₱/kg)",
  "Sack weight (kg)": "Timbang ng sako (kg)",
  "Low stock (kg)": "Paubos kapag (kg)",
  "Opening stock (kg)": "Panimulang stock (kg)",
  "Enter a non-negative weight with up to three decimal places.":
    "Maglagay ng timbang na zero o higit, hanggang tatlong decimal.",
  "Enter a rice name, positive prices and sack weight, and a valid low-stock amount.":
    "Ilagay ang pangalan, presyo, timbang ng sako at tamang paubos na dami.",
  "Add Variety": "Idagdag ang Klase",
  "Unpaid balance": "Natitirang utang",
  "Payment Amount": "Halaga ng Bayad",
  "Pay Full Balance": "Bayaran Lahat",
  "The payment is larger than the unpaid balance.":
    "Mas malaki ang bayad sa natitirang utang.",
  "Enter a valid amount above zero.": "Maglagay ng halagang higit sa zero.",
  "Balance after payment {amount}": "Utang pagkatapos ng bayad {amount}",
  "Recording…": "Itinatala…",
  "Payment History": "Kasaysayan ng Bayad",
  "No payments recorded yet.": "Wala pang naitalang bayad.",
  "Credit Purchases": "Mga Inutang",
  "No credit purchases yet.": "Wala pang inutang.",
  "This rice variety is unavailable.": "Hindi available ang klaseng ito.",
  "Archive {name}?": "I-archive ang {name}?",
  "Restore {name}?": "Ibalik ang {name}?",
  "This removes the variety from checkout. Receipts and stock history stay available. You can restore it later.":
    "Aalisin ito sa bentahan. Mananatili ang resibo at kasaysayan ng stock. Puwede itong ibalik.",
  "Return this variety to Stock and add a delivery before selling it.":
    "Ibalik ito sa Stock at magdagdag ng delivery bago ibenta.",
  "Archive Variety": "I-archive ang Klase",
  "Restore Variety": "Ibalik ang Klase",
  "Could not save. Try again.": "Hindi na-save. Subukan ulit.",
  "Could not save. Please try again.": "Hindi na-save. Subukan ulit.",
  "Could not save.": "Hindi na-save.",
  "e.g. 15": "hal. 15",
  "e.g. Tricycle hauling": "hal. Tricycle na hakot",
  day: "araw",
  "Enter an amount to continue.": "Maglagay ng halaga para tumuloy.",
  "Enter the counted cash to continue.":
    "Ilagay ang nabilang na pera para tumuloy.",
  "Enter a 4 to 6 digit PIN in both boxes.":
    "Maglagay ng 4 hanggang 6 na numerong PIN sa dalawang kahon.",
  // Recovery
  "Set up online saving to recover records on another device.":
    "I-set up ang online saving para maibalik ang records sa ibang device.",
  "Backup & Recovery": "Backup at Pagbawi",
  "Keep a private code outside this device. It opens the latest online copy if you lose this browser.":
    "Itabi ang pribadong code sa labas ng device. Mabubuksan nito ang huling kopya online kung mawala ang browser.",
  "Recovery Code": "Recovery Code",
  "Recover Records": "Bawiin ang Records",
  "Save this code in a password manager now. Anyone with it can read this demo. It will disappear when you leave.":
    "I-save agad ang code sa password manager. Mababasa ng may hawak nito ang demo. Mawawala ito pag-alis mo.",
  "Private recovery code": "Pribadong recovery code",
  Copied: "Nakopya",
  "Copy Code": "Kopyahin ang Code",
  "Creating a code replaces any previous code for this online copy. Save the new one right away.":
    "Papalitan ng bagong code ang dati para sa kopyang online. I-save agad ang bago.",
  "Create New Code": "Gumawa ng Bagong Code",
  "This browser already has records. To keep them safe, open the demo in a fresh browser profile and recover there.":
    "May records na ang browser na ito. Para ligtas, buksan ang demo sa bagong browser profile at doon bawiin.",
  "Use a fresh browser and stop selling on the old device. Only records saved online can be recovered.":
    "Gumamit ng bagong browser at huwag nang magbenta sa lumang device. Ang naka-save online lang ang maibabalik.",
  "Recovery code": "Recovery code",
  "Saved {date} · {receipts} receipts · {weight} of rice":
    "Na-save {date} · {receipts} resibo · {weight} na bigas",
  "Replace the sample records here? After recovery, create a code for this browser’s online copy.":
    "Palitan ang sample records dito? Pagkatapos, gumawa ng code para sa kopyang online ng browser na ito.",
  "Confirm Recovery": "Kumpirmahin ang Pagbawi",
  "Preview Backup": "Silipin ang Backup",
  Cancel: "Kanselahin",
  "Checking online copy…": "Tinitingnan ang kopyang online…",
  "Could not reach the backup. Please try again.":
    "Hindi maabot ang backup. Subukan ulit.",
  "Report range": "Saklaw ng ulat",
  English: "English",
  Filipino: "Filipino",
  "This replaces all sales, payments, prices and stock on this device and its online copy with the original sample records. This cannot be undone.":
    "Papalitan nito ang lahat ng benta, bayad, presyo at stock sa device at online ng orihinal na sample records. Hindi na ito maibabalik.",
  // Ledger errors
  "Choose a rice variety.": "Pumili ng klase ng bigas.",
  "Restore this rice variety before using it.":
    "Ibalik muna ang klaseng ito bago gamitin.",
  "Enter a quantity above zero.": "Maglagay ng dami na higit sa zero.",
  "Choose a valid rice measurement.": "Pumili ng tamang sukat.",
  "Set a valid rice price before selling.":
    "Maglagay ng tamang presyo bago magbenta.",
  "Add rice to this sale first.": "Magdagdag muna ng bigas sa benta.",
  "Cash received must cover the sale total.":
    "Dapat sapat ang perang tinanggap sa kabuuan.",
  "A down payment must be less than the sale total.":
    "Dapat mas mababa ang paunang bayad sa kabuuan.",
  "This sale is unavailable or already cancelled.":
    "Wala na o kinansela na ang bentang ito.",
  "Enter a reason for removing stock.": "Maglagay ng dahilan ng pagbawas.",
  "Check the quantity and available stock.":
    "Tingnan ang dami at natitirang stock.",
  "That rice name already exists. Choose another name.":
    "May ganyang pangalan na. Pumili ng iba.",
  "Enter an expense amount above zero.": "Maglagay ng gastos na higit sa zero.",
  "Enter a quantity that can be measured to the nearest whole gram.":
    "Maglagay ng dami na masusukat hanggang buong gramo.",
  "Enter a quantity with a valid sale total.":
    "Maglagay ng dami na may tamang kabuuan.",
  "Enter a peso amount, such as 50 or 50.50.":
    "Maglagay ng halaga sa piso, gaya ng 50 o 50.50.",
  "The rice price or weight changed. Review the sale before saving.":
    "Nagbago ang presyo o timbang ng bigas. Tingnan ulit bago i-save.",
  "There is not enough {name} in stock.": "Kulang ang stock ng {name}.",
  "The sale total is too large.": "Masyadong malaki ang kabuuan.",
  "Enter a discount smaller than the sale total.":
    "Dapat mas mababa ang discount sa kabuuan.",
  "The Senior/PWD discount is 5%, up to ₱125 a week.":
    "5% ang discount ng Senior/PWD, hanggang ₱125 bawat linggo.",
  "Enter the Senior or PWD ID number.": "Ilagay ang numero ng Senior o PWD ID.",
  "Choose a payment method.": "Pumili ng paraan ng bayad.",
  "Keep the reference number under 40 characters.":
    "Dapat wala pang 40 character ang reference number.",
  "Enter a customer name between 1 and 60 characters.":
    "Maglagay ng pangalan ng customer, hanggang 60 character.",
  "This name already exists. Choose the existing customer or use a distinct name.":
    "May ganitong pangalan na. Piliin ang dating customer o gumamit ng ibang pangalan.",
  "The customer balance is too large.": "Masyadong malaki ang utang.",
  "This customer has paid since this sale. Leave the receipt unchanged.":
    "Nagbayad na ang customer pagkatapos ng bentang ito. Huwag nang baguhin ang resibo.",
  "Cannot cancel this sale because the stock record is invalid.":
    "Hindi makansela ang benta dahil mali ang record ng stock.",
  "Cancelling would make the stock too large.":
    "Magiging masyadong malaki ang stock kapag kinansela.",
  "Enter a payment above zero and no more than the balance.":
    "Maglagay ng bayad na higit sa zero at hindi lampas sa utang.",
  "This entry was already cancelled.": "Nakansela na ang record na ito.",
  "This variety already has that status.":
    "Ganyan na ang status ng klaseng ito.",
  "Record the remaining stock before archiving this variety.":
    "Itala muna ang natitirang stock bago i-archive ang klaseng ito.",
  "Keep the supplier name under 60 characters.":
    "Dapat wala pang 60 character ang pangalan ng supplier.",
  "Enter a valid delivery cost.": "Maglagay ng tamang halaga ng delivery.",
  "Enter a cost per kilo above zero or leave it blank.":
    "Maglagay ng puhunan na higit sa zero o iwanang blangko.",
  "Enter a sack price above zero or leave it blank.":
    "Maglagay ng presyo ng sako na higit sa zero o iwanang blangko.",
  "That rice variety is archived. Open Archived in Stock to restore it.":
    "Naka-archive ang klaseng iyan. Buksan ang Naka-archive sa Stock para ibalik.",
  "Enter a rice name between 1 and 60 characters.":
    "Maglagay ng pangalan ng bigas, hanggang 60 character.",
  "Enter valid prices, sack weight and low-stock level.":
    "Maglagay ng tamang presyo, timbang ng sako at paubos na dami.",
  "Enter an opening weight of zero or more.":
    "Maglagay ng panimulang timbang na zero o higit.",
  "Add at least one rice variety.": "Magdagdag ng kahit isang klase ng bigas.",
  "Choose an expense category.": "Pumili ng uri ng gastos.",
  "Keep the expense note under 120 characters.":
    "Dapat wala pang 120 character ang tala ng gastos.",
  "Choose a valid day to close.": "Pumili ng tamang araw na isasara.",
  "Enter the starting cash and the counted cash.":
    "Ilagay ang panimulang pera at ang nabilang na pera.",
  "Keep the closing note under 150 characters.":
    "Dapat wala pang 150 character ang tala ng pagsasara.",
  "This customer already exists.": "Nasa listahan na ang customer na ito.",
  "This customer is unavailable.": "Wala na sa listahan ang customer na ito.",
  "Collect the balance before removing this customer.":
    "Singilin muna ang utang bago alisin ang customer na ito.",
  "Enter a phone number like 0917 123 4567.":
    "Maglagay ng numero gaya ng 0917 123 4567.",
  "Enter a credit limit above zero or leave it blank.":
    "Maglagay ng limit na higit sa zero o iwanang blangko.",
  "Enter payment terms from 1 to 365 days.":
    "Maglagay ng 1 hanggang 365 na araw ng pagbabayad.",
  "Enter a store name between 1 and 60 characters.":
    "Maglagay ng pangalan ng tindahan, hanggang 60 character.",
  "Shorten the address, phone or receipt message.":
    "Paikliin ang address, cellphone o mensahe sa resibo.",
  "The owner PIN could not be saved.": "Hindi na-save ang PIN ng may-ari.",
  "The owner PIN needs a secure address. Open the app with https:// or on this computer.":
    "Kailangan ng PIN ang ligtas na address. Buksan ang app gamit ang https:// o sa mismong computer.",
  // Saving and backup messages
  "Saved here · Cloud busy": "Naka-save dito · Abala ang cloud",
  "Saved here · Will retry": "Naka-save dito · Susubukan ulit",
  "Cloud is busy. Wait a moment and try again.":
    "Abala ang cloud. Maghintay sandali at subukan ulit.",
  "Updated from another tab": "Na-update mula sa ibang tab",
  "Could not refresh · Reload this tab":
    "Hindi na-refresh · I-reload ang tab na ito",
  "This browser could not open its saved records. Check that site storage is available, then reload.":
    "Hindi mabuksan ng browser ang records. Tingnan kung may storage ang site, tapos i-reload.",
  "Could not open saved records": "Hindi mabuksan ang records",
  "A change is already being saved. Please wait.":
    "May sine-save pa. Maghintay sandali.",
  "Records changed in another tab. Reload and review them before saving.":
    "May nagbago sa ibang tab. I-reload at tingnan bago mag-save.",
  "Could not save on this device. Please try again.":
    "Hindi na-save sa device na ito. Subukan ulit.",
  "Recovery needs a fresh browser profile. Existing records were kept.":
    "Kailangan ng bagong browser profile. Hindi binago ang kasalukuyang records.",
  "Connect to the internet to save a recovery code.":
    "Kumonekta sa internet para mag-save ng recovery code.",
  "Wait until all records are saved online.":
    "Hintaying ma-save online ang lahat ng records.",
  "Could not create a code. Check the connection and try again.":
    "Hindi nakagawa ng code. Tingnan ang internet at subukan ulit.",
  "Connect to the internet to recover records.":
    "Kumonekta sa internet para bawiin ang records.",
  "Enter the full 64-character recovery code.":
    "Ilagay ang buong 64 na character na recovery code.",
  "Could not reach the backup. Try again.":
    "Hindi maabot ang backup. Subukan ulit.",
  "No backup matches this code. Check the latest code.":
    "Walang backup sa code na ito. Tingnan ang pinakabagong code.",
  "The backup changed. Preview it again.": "Nagbago ang backup. Silipin ulit.",
  "This backup is incomplete. No records were changed.":
    "Kulang ang backup na ito. Walang binagong records.",
  "This is not a complete Bigasan POS backup file.":
    "Hindi ito kumpletong backup file ng Bigasan POS.",
  // Help
  "How to use": "Paano gamitin",
  "Quick guide": "Mabilis na gabay",
  "Sell rice": "Magbenta ng bigas",
  "Tap a rice, pick kilo, gantang or sack, then tap a quantity. Add another rice if the customer buys more than one kind.":
    "Pumili ng bigas, kilo, gantang o sako, tapos ang dami. Pindutin ang Magdagdag ng Ibang Bigas kung higit sa isang klase.",
  "Get paid": "Tumanggap ng bayad",
  "Choose Cash, GCash, Maya or Credit. For cash, type what the customer gave or tap a quick amount. The change shows right away.":
    "Pumili ng Cash, GCash, Maya o Utang. Sa cash, ilagay ang inabot ng customer o pindutin ang mabilis na halaga. Lalabas agad ang sukli.",
  "Fix a mistake": "Itama ang mali",
  "Right after a sale, tap Undo Sale within 60 seconds. Later, the owner cancels the sale from Sales History with the PIN.":
    "Pagkatapos ng benta, pindutin ang Bawiin sa loob ng 60 segundo. Pagkatapos noon, sa Mga Benta magkakansela ang may-ari gamit ang PIN.",
  "End of day": "Pagsara ng araw",
  "In Reports, choose Close Today and count the cash drawer. The app shows if it is short or over.":
    "Sa Ulat, pindutin ang Isara ang Araw at bilangin ang kaha. Ipapakita kung kulang o sobra.",
  Keyboard: "Keyboard",
  "Enter completes a ready sale. Number keys 1 to 9 pick a rice.":
    "Enter para tapusin ang handang benta. Numero 1 hanggang 9 para pumili ng bigas.",
  "Got it": "Sige",
  "{n} rice is low on stock": "{n} klase ng bigas ang paubos",
  "{n} rice varieties are low on stock": "{n} klase ng bigas ang paubos",
  "{n} customer is past due": "{n} customer ang lampas sa takdang araw",
  "{n} customers are past due": "{n} customer ang lampas sa takdang araw",
  Remove: "Alisin",
  "Backup File": "Backup File",
  "Save all records to one file and keep it on a USB or another phone. Anyone with the file can read the records.":
    "I-save ang lahat ng tala sa isang file at itago sa USB o ibang telepono. Mababasa ng sinumang may hawak ng file ang mga tala.",
  "Save Backup File": "I-save ang Backup File",
  "Open Backup File": "Buksan ang Backup File",
  "Backup file loaded": "Nabuksan ang backup file",
  "Could not read this file.": "Hindi mabasa ang file na ito.",
  "Loading this file replaces every record on this device. This cannot be undone.":
    "Papalitan ng file na ito ang lahat ng tala sa device na ito. Hindi na ito mababawi.",
  "Replace Records": "Palitan ang mga Tala",
  "The Senior/PWD discount on this sale is up to {amount}.":
    "Hanggang {amount} ang Senior/PWD discount sa bentang ito.",
  "A down payment must be less than the total. Choose Cash, GCash or Maya for full payment.":
    "Dapat mas mababa sa kabuuan ang paunang bayad. Piliin ang Cash, GCash o Maya kung buo ang bayad.",
  "How Much?": "Gaano Karami?",
  Peso: "Piso",
  "Set amount to ₱{n}": "Gawing ₱{n} ang halaga",
  "The weight follows the peso amount.": "Susunod ang timbang sa halaga.",
  "Senior or PWD ID number": "Numero ng Senior o PWD ID",
  "Senior/PWD discount (₱)": "Senior/PWD discount (₱)",
  "5% off, up to ₱125 a week. Check the booklet for discounts already used this week.":
    "5% na bawas, hanggang ₱125 bawat linggo. Tingnan sa booklet ang nagamit na ngayong linggo.",
  "Remove discount": "Alisin ang discount",
  "Senior/PWD 5%": "Senior/PWD 5%",
  "Down payment by": "Paraan ng paunang bayad",
  "Paid from": "Saan galing ang bayad",
  "Other money": "Ibang pera",
  "Cash drawer": "Kaha",
  "This is the average of the old and new stock.":
    "Ito ang average ng luma at bagong stock.",
  "Price per sack (₱, optional)": "Presyo bawat sako (₱, opsyonal)",
  "Enter a rice name, prices and a sack weight above zero, and a valid low-stock amount.":
    "Ilagay ang pangalan ng bigas, presyo at timbang ng sako na higit sa zero, at tamang dami para sa paubos na stock.",
  "Credit statement": "Listahan ng utang",
  "Cancel {entry}": "Kanselahin ang {entry}",
  payment: "bayad",
  "Remove Customer": "Alisin ang Customer",
  "Customer removed": "Naalis ang customer",
  "Payment cancelled": "Nakansela ang bayad",
  "Expense cancelled": "Nakansela ang gastos",
  "Closing cancelled": "Nakansela ang pagsasara",
  "Your shop is ready": "Handa na ang tindahan mo",
  "Removing hides the customer from the list. Receipts stay, and adding the same name brings the customer back.":
    "Mawawala ang customer sa listahan. Mananatili ang mga resibo, at babalik ang customer kapag idinagdag ulit ang pangalan.",
  "Rice deliveries paid from the drawer":
    "Deliver na bigas na binayaran mula sa kaha",
  "Senior/PWD discount": "Senior/PWD discount",
  "{qty} · {weight} at {price}/sack": "{qty} · {weight} sa {price}/sako",
  "Show with PIN": "Ipakita gamit ang PIN",
  Closing: "Pagsasara",
  "On. The PIN is needed to see cost and profit, cancel entries, give discounts, edit prices, remove stock, export files and change settings. It locks again after 5 minutes.":
    "Naka-on. Kailangan ang PIN para makita ang puhunan at tubo, magkansela, magbigay ng discount, magbago ng presyo, magbawas ng stock, mag-export ng file at magbago ng settings. Magla-lock ulit pagkatapos ng 5 minuto.",
  "Off. Set a 4 to 6 digit PIN so staff cannot see profit, cancel sales or change prices.":
    "Naka-off. Maglagay ng PIN na 4 hanggang 6 na numero para hindi makita ng tauhan ang tubo, makapagkansela ng benta o makapagbago ng presyo.",
  "First Screen": "Unang Screen",
  "The screen this device shows when the app opens.":
    "Ang screen na lalabas sa device na ito pagbukas ng app.",
  "Set Up My Shop": "Ayusin ang Tindahan Ko",
  "Try the app with your own rice and prices. This clears the sample records.":
    "Subukan ang app gamit ang sarili mong bigas at presyo. Mabubura ang mga sample na tala.",
  "Start Setup": "Simulan",
  "This clears every record on this device and brings back the samples. No real payments are processed.":
    "Mabubura ang lahat ng tala sa device na ito at babalik ang mga sample. Walang totoong bayad na pinoproseso.",
  "Enter the shop's own rice and prices. The sample sales, customers and expenses are cleared.":
    "Ilagay ang sariling bigas at presyo ng tindahan. Mabubura ang mga sample na benta, customer at gastos.",
  "Address (optional)": "Address (opsyonal)",
  "Rice varieties": "Mga klase ng bigas",
  "Variety {n}": "Klase {n}",
  "Price (₱/kg)": "Presyo (₱/kg)",
  "Stock now (kg)": "Stock ngayon (kg)",
  "Remove {name}": "Alisin ang {name}",
  "Add Another Variety": "Magdagdag ng Klase",
  "Start With My Shop": "Simulan ang Tindahan Ko",
  "Restore Demo Data in Settings brings the samples back.":
    "Ibabalik ng Restore Demo Data sa Settings ang mga sample.",
  "Enter the store name, and a name, price and sack weight for each rice.":
    "Ilagay ang pangalan ng tindahan, at ang pangalan, presyo at timbang ng sako ng bawat bigas.",
  "Paid from the drawer": "Binayaran mula sa kaha",
  "Lock owner view": "I-lock ang view ng may-ari",
  Lock: "I-lock",
  "Saved here": "Naka-save dito",
  "Could not check the PIN.": "Hindi masuri ang PIN.",
  "Add stock to {name}, {weight} remaining":
    "Dagdagan ang stock ng {name}, {weight} ang natitira",
  "Cancel this entry?": "Kanselahin ang entry na ito?",
  "Use this for a typing mistake. The entry stays in the list as Cancelled and stops counting.":
    "Gamitin ito kung mali ang nai-type. Mananatili ang entry bilang Kinansela at hindi na bibilangin.",
  "Yes, Cancel Entry": "Oo, Kanselahin",
  "Tap a rice, pick kilo, gantang, sack or a peso amount, then tap how much. Add another rice if the customer buys more than one kind.":
    "Pindutin ang bigas, piliin ang kilo, gantang, sako o halaga sa piso, saka pindutin kung gaano karami. Magdagdag ng bigas kung higit sa isang klase ang binibili.",
  "Number keys 1 to 9 pick a rice. Then type the quantity. Enter completes a ready sale.":
    "Pumipili ng bigas ang mga numerong 1 hanggang 9. Saka i-type ang dami. Tinatapos ng Enter ang handang benta.",
  "{amount} worth": "halagang {amount}",
  "Unexpected cloud version.": "Hindi inaasahang bersyon ng online copy.",
  "Missing local records.": "Walang nakitang tala sa device na ito.",
  "Unexpected backup revision": "Hindi inaasahang bersyon ng backup",
  "How Customers Paid": "Paano Nagbayad ang mga Customer",
  "Where the Money Went": "Saan Napunta ang Pera",
  "Add the cost of your rice in Stock to see this.":
    "Ilagay ang puhunan ng bigas sa Stock para makita ito.",
  "You spent {amount} more than you sold.":
    "Mas malaki ng {amount} ang nagastos kaysa sa benta.",
  "From every ₱100 you sell, you keep {amount}.":
    "Sa bawat ₱100 na benta, {amount} ang natitira sa iyo.",
  "Cost of the rice sold": "Puhunan sa nabentang bigas",
  "Left for you": "Natira sa iyo",
  "{n} sales are not counted because their rice has no cost.":
    "{n} benta ang hindi kasama dahil walang puhunan ang bigas.",
  "{name} earns you the most.": "{name} ang may pinakamalaking tubo.",
  "{name} brings in the most sales.": "{name} ang may pinakamalaking benta.",
  "Rank by": "Ayusin ayon sa",
  "No cost yet": "Wala pang puhunan",
  "Busy Times": "Oras na Maraming Customer",
  "Shows after two weeks of sales.":
    "Lalabas ito pagkatapos ng dalawang linggong benta.",
  "Busiest: {day}, {time}.": "Pinakamaraming customer: {day}, {time}.",
  Busy: "Marami",
  Normal: "Katamtaman",
  Quiet: "Kaunti",
  "{day}, {time}: {sales} in the last {weeks} weeks.":
    "{day}, {time}: {sales} sa huling {weeks} linggo.",
  "How Long Stock Lasts": "Ilang Araw Tatagal ang Stock",
  "less than 1 day": "wala pang 1 araw",
  "about {time}": "mga {time}",
  "{name} is out of stock.": "Ubos na ang {name}.",
  "{name} runs out first, in {time}.":
    "Unang mauubos ang {name}, sa loob ng {time}.",
  "No rice runs out this week.": "Walang bigas na mauubos ngayong linggo.",
  "Order now": "Umorder na",
  "Order soon": "Malapit nang umorder",
  "No recent sales": "Walang bagong benta",
  "Based on how fast each rice sold in the last 4 weeks.":
    "Batay sa bilis ng benta ng bawat bigas sa huling 4 na linggo.",
  "Today so far": "Ngayong araw",
  "Yesterday, up to this time": "Kahapon, hanggang sa ganitong oras",
  "These 7 days": "Itong 7 araw",
  "The 7 days before": "Naunang 7 araw",
  "These 30 days": "Itong 30 araw",
  "The 30 days before": "Naunang 30 araw",
  "This month so far": "Ngayong buwan",
  "Same days last month": "Parehong mga araw noong nakaraang buwan",
  "You sold more by": "Mas mataas ang benta ng",
  "You sold less by": "Mas mababa ang benta ng",
  Difference: "Pagkakaiba",
  "Today is not over, so both totals stop at the same time of day.":
    "Hindi pa tapos ang araw, kaya parehong oras ang hangganan ng dalawang kabuuan.",
  "Best day: {day}, with {amount}.": "Pinakamalakas na araw: {day}, {amount}.",
  "to {day}": "– {day}",
  "Each bar adds up {n} days.": "Bawat bar ay kabuuan ng {n} araw.",
  "Each bar adds up {n} days. The last bar is not full yet.":
    "Bawat bar ay kabuuan ng {n} araw. Hindi pa buo ang huling bar.",
  "Fill Demo Data": "Lagyan ng Sample",
  "Not enough rice left. Add stock first.":
    "Kulang na ang bigas. Magdagdag muna ng stock.",
  "Wet sack": "Basang sako",
  "Prices up by ₱2 per kilo": "Tumaas ng ₱2 kada kilo ang presyo",
  "Drawer is ₱20 short": "Kulang ng ₱20 ang kaha",
  "Drawer is balanced": "Tugma ang kaha",
  "The demo PIN is {pin}. Remember it.": "{pin} ang demo PIN. Tandaan ito.",
  "Cash sale with change": "Cash na may sukli",
  "Two kinds of rice in one sale": "Dalawang klase ng bigas sa isang benta",
  "GCash payment": "Bayad sa GCash",
  "Credit with a down payment": "Utang na may paunang bayad",
  "Rice worth ₱50": "Bigas na halagang ₱50",
  "Wholesale by the sack": "Wholesale na sako",
  "Senior discount": "Discount ng Senior",
  "Show Saved Records": "Ipakita ang Naka-save",
  "These are sample numbers. The saved records are not changed.":
    "Mga sample lang ito. Walang nagbago sa mga naka-save na tala.",
  Yesterday: "Kahapon",
  "Choose Dates": "Pumili ng Petsa",
  "Which days": "Aling mga araw",
  "Show by payment": "Ipakita ayon sa bayad",
  "Tap a sale to see its receipt, print it again or cancel it.":
    "Pindutin ang benta para makita ang resibo, i-print ulit o kanselahin.",
  "{n} sale": "{n} benta",
  "{n} sales": "{n} benta",
  "{n} not counted": "{n} hindi kasama",
  "{n} cancelled, not counted": "{n} kinansela, hindi kasama",
  receipt: "resibo",
  "newest first": "pinakabago ang una",
  "+{n} more": "+{n} pa",
  "{amount} discount": "{amount} discount",
  "No sales yet": "Wala pang benta",
  "Every sale you complete is listed here.":
    "Dito nakalista ang bawat natapos na benta.",
  "No sales match": "Walang tugmang benta",
  "Check the spelling, or clear the filters to see every sale.":
    "Tingnan ang baybay, o alisin ang filter para makita ang lahat ng benta.",
  "The sale may be on another day. Look in all sales, or clear the filters.":
    "Baka nasa ibang araw ang benta. Hanapin sa lahat ng benta, o alisin ang filter.",
  "Look in All Sales": "Hanapin sa Lahat ng Benta",
  "No sales today yet": "Wala pang benta ngayon",
  "No sales on these days": "Walang benta sa mga araw na ito",
  "Older receipts are still saved.": "Naka-save pa rin ang mga lumang resibo.",
  "See All Sales": "Tingnan ang Lahat ng Benta",
  "See credit of {name}": "Tingnan ang utang ni {name}",
  "Wrong sale?": "Mali ang benta?",
  "Cancel it to return the rice to stock and take the amount off your sales.":
    "Kanselahin ito para maibalik ang bigas sa stock at mabawas ang halaga sa benta.",
  "This needs the owner PIN.": "Kailangan ang PIN ng may-ari.",
  "The rice went back to stock. This sale is not counted.":
    "Naibalik ang bigas sa stock. Hindi kasama sa bilang ang bentang ito.",
  "Could not reach the internet. Check the connection.":
    "Hindi maabot ang internet. Tingnan ang koneksyon.",
  "Open the link in your email first, then sign in.":
    "Buksan muna ang link sa email mo, saka mag-sign in.",
  "The email or password is wrong.": "Mali ang email o password.",
  "Too many tries. Wait a few minutes, then try again.":
    "Masyadong maraming subok. Maghintay ng ilang minuto, saka subukan ulit.",
  "This email already has an account. Sign in instead.":
    "May account na ang email na ito. Mag-sign in na lang.",
  "Choose a longer password that is harder to guess.":
    "Pumili ng mas mahabang password na mahirap hulaan.",
  "Check the email address and password.": "Tingnan ang email at password.",
  "The shared shop is missing.": "Hindi makita ang pinagsasaluhang tindahan.",
  "Connect to the internet first. This changes every device.":
    "Kumonekta muna sa internet. Mababago nito ang lahat ng device.",
  "Another device just saved a change. Try again.":
    "May kakasave lang sa ibang device. Subukan ulit.",
  "Use the same email as before on this device.":
    "Gamitin ang dating email sa device na ito.",
  "Could not open the shared shop. Try again.":
    "Hindi mabuksan ang pinagsasaluhang tindahan. Subukan ulit.",
  "Sign in again to share records.":
    "Mag-sign in ulit para magkasabay ang mga tala.",
  "Saved here · Sign in again": "Naka-save dito · Mag-sign in ulit",
  "Marked as checked": "Namarkahang natingnan na",
  "This replaces all sales, payments, prices and stock on every device of this shop with the original sample records. This cannot be undone.":
    "Papalitan nito ng mga sample ang lahat ng benta, bayad, presyo at stock sa bawat device ng tindahang ito. Hindi na ito mababawi.",
  "Changes saved online show on every device of this shop.":
    "Makikita sa bawat device ng tindahang ito ang mga naka-save online.",
  "This clears every record on every device of this shop and brings back the samples. No real payments are processed.":
    "Buburahin nito ang lahat ng tala sa bawat device ng tindahang ito at ibabalik ang mga sample. Walang totoong bayad na pinoproseso.",
  "Please check": "Pakitingnan",
  "{name} is {weight} below zero. More was sold than the app had. Count the rice, then add stock.":
    "Kulang ng {weight} ang {name}. Mas marami ang nabenta kaysa nasa app. Bilangin ang bigas, saka magdagdag ng stock.",
  "{name} paid {amount} more than the balance. Give it back, or cancel the extra payment.":
    "Sobra ng {amount} ang bayad ni {name}. Ibalik ito, o kanselahin ang sobrang bayad.",
  Checked: "Natingnan na",
  Open: "Buksan",
  "A sale of {amount} was not added, because its rice is no longer in the records.":
    "Hindi naidagdag ang bentang {amount}, dahil wala na sa tala ang bigas nito.",
  "A payment of {amount} from {name} was not added, because the customer is no longer in the records.":
    "Hindi naidagdag ang bayad na {amount} ni {name}, dahil wala na siya sa tala.",
  "A stock change of {weight} was not added, because its rice is no longer in the records.":
    "Hindi naidagdag ang pagbabago sa stock na {weight}, dahil wala na sa tala ang bigas nito.",
  "A sale of {amount} to {name} was not cancelled, because the customer already paid.":
    "Hindi nakansela ang bentang {amount} kay {name}, dahil nakabayad na siya.",
  "{name} was not removed, because there is a new balance.":
    "Hindi naalis si {name}, dahil may bagong utang.",
  "{name} was not archived, because its stock changed.":
    "Hindi na-archive ang {name}, dahil nagbago ang stock nito.",
  "The new details of {name} were not saved. Check its name and prices.":
    "Hindi na-save ang bagong detalye ng {name}. Tingnan ang pangalan at presyo nito.",
  "One change from another device was not saved. Check your latest entries.":
    "May isang pagbabago mula sa ibang device na hindi na-save. Tingnan ang mga huling entry.",
  "Both devices added {name}. The second one is now {other}.":
    "Parehong nagdagdag ng {name} ang dalawang device. {other} na ang pangalawa.",
  "Something from {day} arrived after that day was closed. Check the closing in Reports.":
    "May dumating na tala para sa {day} pagkatapos isara ang araw na iyon. Tingnan ang pagsasara sa Ulat.",
  "Use Phone and Computer Together": "Pagsabayin ang Phone at Computer",
  "Sign in with the same email on each device. Sales, stock and credit then show on all of them. You can still sell without internet.":
    "Mag-sign in gamit ang parehong email sa bawat device. Makikita sa lahat ang benta, stock at utang. Makakabenta ka pa rin kahit walang internet.",
  "Create Account": "Gumawa ng Account",
  "Sign In": "Mag-sign In",
  Email: "Email",
  Password: "Password",
  "At least 8 characters. Write it down, because you need it on the other device.":
    "Hindi bababa sa 8 character. Isulat ito, dahil kailangan ito sa kabilang device.",
  "This device shares records as {email}.":
    "Kasabay ang mga tala ng device na ito bilang {email}.",
  "On your other device, open Settings here in the app and choose Sign In with this email.":
    "Sa kabila mong device, buksan ang Settings ng app at piliin ang Mag-sign In gamit ang email na ito.",
  "Sign in again so this device can send its records.":
    "Mag-sign in ulit para maipadala ng device na ito ang mga tala.",
  "Stop Sharing on This Device": "Itigil ang Pagsabay sa Device na Ito",
  "The shop stays online and on your other devices. This device goes back to the sample records.":
    "Mananatili ang tindahan online at sa iba mong device. Babalik sa mga sample ang device na ito.",
  "Yes, Stop Sharing": "Oo, Itigil",
  "Put the records of this device online?":
    "Ilagay online ang mga tala ng device na ito?",
  "This account has no shop yet. It will start with the {receipts} receipts on this device.":
    "Wala pang tindahan ang account na ito. Magsisimula ito sa {receipts} resibo ng device na ito.",
  "Open your shop on this device?": "Buksan ang tindahan mo sa device na ito?",
  "The records of {shop} will replace the {receipts} receipts on this device. Save a backup file first if you need them.":
    "Papalitan ng mga tala ng {shop} ang {receipts} resibo sa device na ito. Mag-save muna ng backup file kung kailangan mo ang mga ito.",
  "Share This Shop": "Ibahagi ang Tindahang Ito",
  "Open My Shop": "Buksan ang Tindahan Ko",
  "This device now shares your shop":
    "Kasabay na ng tindahan mo ang device na ito",
  "Sharing stopped": "Itinigil ang pagsabay",
  "Connecting…": "Kumokonekta…",
  "Could not connect. Try again.": "Hindi makakonekta. Subukan ulit.",
  "The file was not saved. Try again.": "Hindi na-save ang file. Subukan ulit.",
  "Use at least 8 characters.": "Gumamit ng hindi bababa sa 8 character.",
  "Wrong password. Try again.": "Mali ang password. Subukan ulit.",
  "This recovery code does not match.": "Hindi tugma ang recovery code na ito.",
  "Enter the full 25-character recovery code.":
    "Ilagay ang buong 25-character na recovery code.",
  "This device lost its own key, so the password is not enough. Use the recovery code.":
    "Nawala ang sariling susi ng device na ito, kaya kulang ang password. Gamitin ang recovery code.",
  "This device could not protect the records.":
    "Hindi maprotektahan ng device na ito ang mga tala.",
  "These records are locked.": "Naka-lock ang mga talang ito.",
  "This shop is locked. Open it in the installed app.":
    "Naka-lock ang tindahang ito. Buksan ito sa naka-install na app.",
  "This account was used in the browser and is not encrypted. Create a new account.":
    "Ginamit sa browser ang account na ito at hindi naka-encrypt. Gumawa ng bagong account.",
  "New password": "Bagong password",
  "Repeat password": "Ulitin ang password",
  "The passwords do not match.": "Hindi magkapareho ang mga password.",
  "Protect your shop": "Protektahan ang tindahan mo",
  "Choose a password. It locks your sales, stock and credit on this device. You type it each time you open the app.":
    "Pumili ng password. Ila-lock nito ang benta, stock at utang sa device na ito. Ilalagay mo ito tuwing bubuksan ang app.",
  "Write down your recovery code": "Isulat ang recovery code mo",
  "Write it on paper and keep it at home, not beside this device. It opens your records if you forget the password, and it opens your backup files.":
    "Isulat sa papel at itago sa bahay, hindi sa tabi ng device na ito. Bubuksan nito ang mga tala kung makalimutan mo ang password, pati ang mga backup file.",
  "If you lose both the password and this code, nobody can open the records. We cannot either.":
    "Kapag nawala ang password at ang code na ito, walang makakabukas ng mga tala. Kahit kami.",
  "Type the last 5 characters of the code":
    "I-type ang huling 5 character ng code",
  "That does not match the end of the code.":
    "Hindi iyon tugma sa dulo ng code.",
  "I Wrote It Down": "Naisulat Ko Na",
  "Your shop is locked": "Naka-lock ang tindahan mo",
  "Forgot the password?": "Nakalimutan ang password?",
  "Use the recovery code": "Gamitin ang recovery code",
  "Set New Password": "Itakda ang Bagong Password",
  "Too many wrong tries. Wait {n} seconds.":
    "Masyadong maraming maling subok. Maghintay ng {n} segundo.",
  "Could not open the records. Try again.":
    "Hindi mabuksan ang mga tala. Subukan ulit.",
  "The app could not start its protection. Close it and open it again. Your records were not changed.":
    "Hindi masimulan ng app ang proteksyon nito. Isara at buksan ulit. Hindi nabago ang mga tala mo.",
  "App Lock": "Lock ng App",
  "The records on this device are encrypted. The app locks when nobody uses it.":
    "Naka-encrypt ang mga tala sa device na ito. Nagla-lock ang app kapag walang gumagamit.",
  "Lock after": "Mag-lock pagkatapos ng",
  "{n} minutes": "{n} minuto",
  "Lock Now": "I-lock Ngayon",
  "Change Password": "Palitan ang Password",
  "Show Recovery Code": "Ipakita ang Recovery Code",
  "Write it on paper. Do not take a photo of it.":
    "Isulat sa papel. Huwag kunan ng litrato.",
  "Hide Code": "Itago ang Code",
  "Show Code": "Ipakita ang Code",
  "Current password": "Kasalukuyang password",
  "Password changed": "Napalitan ang password",
  "Automatic Backup": "Awtomatikong Backup",
  "The last backup file could not be saved. The app tries again.":
    "Hindi na-save ang huling backup file. Susubukan ulit ng app.",
  "Last saved {date}. One encrypted file per day.":
    "Huling na-save {date}. Isang naka-encrypt na file bawat araw.",
  "The first backup file is saved in a moment.":
    "Mase-save ang unang backup file maya-maya.",
  "Copy these files to a USB often. They help if this device breaks or is stolen.":
    "Kopyahin nang madalas sa USB ang mga file na ito. Makakatulong ito kung masira o manakaw ang device.",
  "Open Backup Folder": "Buksan ang Backup Folder",
  "Save all records to one encrypted file and keep it on a USB. Only this device or the recovery code can open it.":
    "I-save ang lahat ng tala sa isang naka-encrypt na file at itago sa USB. Ang device na ito o ang recovery code lang ang makakabukas nito.",
  "This file is encrypted. Type the recovery code of the device that saved it.":
    "Naka-encrypt ang file na ito. I-type ang recovery code ng device na nag-save nito.",
  "This shop is encrypted. Type the recovery code of the device that started it. That code then also works for this device.":
    "Naka-encrypt ang tindahang ito. I-type ang recovery code ng device na nagsimula nito. Gagana na rin ang code na iyon sa device na ito.",
};

export const t = (text: string) => (lang === "fil" && fil[text]) || text;

/** Translates text, then fills {name} slots with the given values. */
export const tr = (text: string, values: Record<string, string | number>) =>
  t(text).replace(/\{(\w+)\}/g, (slot, key: string) =>
    key in values ? String(values[key]) : slot,
  );

/** Unit name in lower case, as staff say it: "2 gantang", "1 sack". */
export const unitText = (qty: number, unit: Unit) =>
  unit === "Peso"
    ? tr("{amount} worth", { amount: money(qty * 100) })
    : `${qty} ${t(unit === "Sack" && qty !== 1 ? "sacks" : unit.toLowerCase())}`;

/** The message of an error in the chosen language, with its names filled in. */
export function explain(error: unknown, fallback: string) {
  if (!(error instanceof Error)) return t(fallback);
  const { text, slots } = error as Partial<ReturnType<typeof problem>>;
  return text && slots ? tr(text, slots) : t(error.message);
}

/** "1 day" or "15 days". Filipino uses "araw" for both. */
export const days = (n: number) => `${n} ${t(n === 1 ? "day" : "days")}`;

/** "1 sale" or "12 sales" in the chosen language. */
export const salesCount = (n: number) =>
  tr(n === 1 ? "{n} sale" : "{n} sales", { n: count(n) });

/** Locale for dates and times in the chosen language. */
export const locale = () => (lang === "fil" ? "fil-PH" : "en-US");

/** Exported for the translation coverage test. */
export const filipino = fil;
