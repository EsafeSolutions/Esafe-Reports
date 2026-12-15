export const salespeople = [
  "Nuwan Perera",
  "Ishara Silva",
  "Ramesh Fernando",
  "Chaminda Wijesinghe",
];
export const territories = ["Western", "Central", "Southern", "Northern"];
export const customers = [
  "Abans PLC",
  "Cargills Food City",
  "DSI Holdings",
  "Hayleys PLC",
  "Keells Super",
  "Lanka Hospitals",
  "Softlogic Retail",
  "Singer Sri Lanka",
  "Arpico Supercentre",
  "Dialog Axiata",
  "Hemas Holdings",
  "John Keells Holdings",
  "Laugfs Holdings",
  "MAS Holdings",
  "Nawaloka Hospitals",
  "ODEL",
  "Richard Pieris",
  "Sampath Traders",
  "The Factory Outlet",
  "Union Chemists",
  "Vallibel One",
  "Wijaya Products",
  "Zesta Ceylon",
  "Sunshine Holdings",
];
export const products = [
  "Safety helmet",
  "Work gloves",
  "Safety boots",
  "Reflective vest",
  "Fire extinguisher",
  "Safety goggles",
  "First aid kit",
  "Respirator mask",
  "Ear defenders",
  "Fall arrest harness",
  "Warning sign",
  "Coverall",
];
export const suppliers = [
  "Atlas Safety Supplies",
  "Ceylon Industrial",
  "Global Protection",
  "Lanka Safety Co.",
  "Metro Imports",
  "Northstar Trading",
  "Premier Equipment",
  "SafeTech Industries",
];
const iso = (m, d) =>
  `2026-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
export const transactions = customers.flatMap((customer, c) =>
  Array.from({ length: 12 }, (_, m) =>
    Array.from({ length: 2 }, (_, j) => {
      const seed = c * 29 + m * 17 + j * 11;
      const qty = 10 + (seed % 60);
      const price = 650 + (seed % 20) * 175;
      const amount = qty * price * 100;
      const day = 4 + j * 14 + (c % 6);
      const date = iso(m + 1, day);
      const receiptDate = new Date(Date.UTC(2026, m, day + 8))
        .toISOString()
        .slice(0, 10);
      const paid = Math.round(amount * [1, 0.8, 0.65, 1, 0.4, 0.9][seed % 6]);
      return {
        id: `SINV-2026-${String(c * 24 + m * 2 + j + 1).padStart(5, "0")}`,
        date,
        receiptDate,
        customer,
        salesperson: salespeople[c % 4],
        territory: territories[Math.floor(c / 6)],
        product: products[(c + j + m) % 12],
        supplier: suppliers[(c + j) % 8],
        qty,
        amount,
        paid,
        cost: Math.round(amount * 0.67),
        purchasePaid: Math.round(amount * 0.67 * 0.78),
      };
    }),
  ).flat(),
);
export const reports = [
  {
    id: "customer",
    name: "Customer summary",
    title: "Customer sales & collections",
    subtitle: "Your customers, sales and collections. All in one place.",
    dimension: "customer",
    entity: "customers",
    icon: "users",
  },
  {
    id: "salesperson",
    name: "Salesperson summary",
    title: "Salesperson performance",
    subtitle: "Connect every sale and collection to the person behind it.",
    dimension: "salesperson",
    entity: "salespeople",
    icon: "user",
  },
  {
    id: "product",
    name: "Product sales",
    title: "Product sales summary",
    subtitle: "See what sells, how much, and where.",
    dimension: "product",
    entity: "products",
    icon: "box",
  },
  {
    id: "supplier",
    name: "Supplier summary",
    title: "Supplier purchases & payments",
    subtitle: "A clear view of your suppliers, purchases and balances.",
    dimension: "supplier",
    entity: "suppliers",
    icon: "truck",
  },
  {
    id: "territory",
    name: "Territory sales",
    title: "Sales by territory",
    subtitle: "Understand performance across every territory.",
    dimension: "territory",
    entity: "territories",
    icon: "map",
  },
  {
    id: "collections",
    name: "Collections",
    title: "Payments received",
    subtitle: "Follow receipts by payment date, customer and salesperson.",
    dimension: "customer",
    entity: "customers",
    icon: "coins",
  },
  {
    id: "commission",
    name: "Commissions",
    title: "Sales commission calculator",
    subtitle: "Calculate commissions with a clear, adjustable basis.",
    dimension: "salesperson",
    entity: "salespeople",
    icon: "percent",
  },
];
export const dimensions = {
  customer: "Customer",
  salesperson: "Salesperson",
  product: "Product",
  supplier: "Supplier",
  territory: "Territory",
};
export const initialConfig = {
  report: "customer",
  from: "2026-10-01",
  to: "2026-12-31",
  salesperson: "",
  territory: "",
  search: "",
  view: "Spreadsheet",
  pinnedColumns: ["name"],
  pinnedRows: [],
  hidden: [],
  order: [],
  sort: { key: "name", direction: 1 },
  min: 0,
  commissionRate: 3,
  commissionBasis: "received",
  custom: null,
};
export const starterTemplates = [
  {
    id: "starter-1",
    name: "Quarterly customer review",
    config: { ...initialConfig },
  },
  {
    id: "starter-2",
    name: "Sales team collections",
    config: {
      ...initialConfig,
      report: "salesperson",
      hidden: ["month-2026-10", "month-2026-11", "month-2026-12"],
    },
  },
  {
    id: "starter-3",
    name: "Territory performance",
    config: { ...initialConfig, report: "territory", view: "Summary" },
  },
];
