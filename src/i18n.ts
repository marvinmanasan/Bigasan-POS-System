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
  "Cash Received": "Perang Natanggap",
  "Rice Remaining": "Natitirang Bigas",
  "Unpaid Credit": "Hindi Pa Bayad na Utang",
  sales: "benta",
  profit: "tubo",
  "Collected today": "Natanggap ngayon",
  variety: "klase",
  varieties: "klase",
  low: "paubos",
  customers: "customer",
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
  outstanding: "kabuuang utang",
  "Add Customer": "Magdagdag ng Customer",
  "Search customers": "Hanapin ang customer",
  "Record Payment": "Itala ang Bayad",
  "Fully paid": "Bayad na lahat",
  limit: "limit",
  Overdue: "Lampas na",
  "No matching customers.": "Walang tugmang customer.",
  Export: "I-export",
  "All Sales": "Lahat ng Benta",
  Today: "Ngayon",
  "Search customer, rice or receipt no.":
    "Hanapin ang customer, bigas o resibo",
  From: "Mula",
  To: "Hanggang",
  Payment: "Bayad",
  All: "Lahat",
  Cash: "Cash",
  GCash: "GCash",
  Maya: "Maya",
  Cancelled: "Kinansela",
  receipts: "resibo",
  "in sales": "na benta",
  "Clear filters": "Alisin ang filter",
  Previous: "Nakaraan",
  Next: "Susunod",
  "No sales match these filters.": "Walang bentang tugma.",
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
  "oldest unpaid credit is": "ang pinakalumang utang ay",
  "days old": "araw na",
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
  Margin: "Tubo",
  retail: "retail",
  wholesale: "wholesale",
  "Stock value at cost": "Halaga ng stock sa puhunan",
  "without cost": "walang puhunan",
  Cost: "Puhunan",
  "No cost set": "Walang puhunan",
  "7 Days": "7 Araw",
  "30 Days": "30 Araw",
  "This Month": "Ngayong Buwan",
  "Gross Profit": "Kabuuang Tubo",
  Expenses: "Gastos",
  "Net Profit": "Malinis na Tubo",
  "sales without cost": "benta na walang puhunan",
  margin: "tubo",
  entries: "tala",
  "Gross profit minus expenses": "Tubo bawas gastos",
  "Daily Sales": "Benta Kada Araw",
  Payments: "Mga Bayad",
  "Added to customer balances": "Idinagdag sa utang ng customer",
  "Includes credit down payments": "Kasama ang paunang bayad",
  "E-wallet": "E-wallet",
  "Credit collected": "Nasingil na utang",
  "Installments received": "Mga hulog na natanggap",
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
  "Retail {price}/kg": "Retail {price}/kg",
  "Wholesale {price}/kg": "Wholesale {price}/kg",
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
  "Cost and margin are hidden. Unlock with the owner PIN to see them.":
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
  "No sales today yet. Choose All Sales to see older receipts.":
    "Wala pang benta ngayon. Pindutin ang Lahat ng Benta para sa mga luma.",
  "{n} rice is low on stock": "{n} klase ng bigas ang paubos",
  "{n} rice varieties are low on stock": "{n} klase ng bigas ang paubos",
  "{n} customer is past due": "{n} customer ang lampas sa takdang araw",
  "{n} customers are past due": "{n} customer ang lampas sa takdang araw",
};

export const t = (text: string) => (lang === "fil" && fil[text]) || text;

/** Translates text, then fills {name} slots with the given values. */
export const tr = (text: string, values: Record<string, string | number>) =>
  t(text).replace(/\{(\w+)\}/g, (slot, key: string) =>
    key in values ? String(values[key]) : slot,
  );

/** Unit name in lower case, as staff say it: "2 gantang", "1 sack". */
export const unitText = (qty: number, unit: "Kilo" | "Gantang" | "Sack") =>
  `${qty} ${t(unit === "Sack" && qty !== 1 ? "sacks" : unit.toLowerCase())}`;

/** "1 day" or "15 days". Filipino uses "araw" for both. */
export const days = (n: number) => `${n} ${t(n === 1 ? "day" : "days")}`;

/** Locale for dates and times in the chosen language. */
export const locale = () => (lang === "fil" ? "fil-PH" : "en-US");

/** Exported for the translation coverage test. */
export const filipino = fil;
