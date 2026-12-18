import { jsPDF } from "jspdf";
import { money } from "./reportEngine.js";
import { outstandingGroups, outstandingTotal } from "./outstanding.js";

export function createOutstandingPDF(
  rows,
  filters,
  {
    company,
    currency,
    combined = false,
    allTimeBalance,
    generatedAt = new Date(),
  },
) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const left = 12,
    right = 198,
    bottom = 278;
  let y = 0,
    currentPerson = "";
  const text = (s, x, yy, options) =>
    pdf.text(
      String(s ?? "").replace(/[\u0000-\u0009\u000b-\u001f]/g, " "),
      x,
      yy,
      options,
    );
  const line = () => pdf.line(left, y, right, y);
  const header = () => {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    text(company || "ESAFE Demo Company", left, 15);
    pdf.setFontSize(10);
    text("A/R AGING DETAIL (CUSTOMER WISE)", left, 22);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    const description = `As of: ${filters.asOf} | ${currency} | Documents: ${filters.from || "All time"} to ${filters.to || filters.asOf}\nSalesperson: ${currentPerson || filters.salesperson || "All"} | Customer: ${filters.customer || "All"} | Territory: ${filters.territory || "All"}`;
    const lines = pdf.splitTextToSize(description, 184);
    text(lines.join("\n"), left, 28);
    y = 30 + lines.length * 4;
    if (allTimeBalance !== undefined) {
      text(
        `All-time outstanding through As-of date: ${money(allTimeBalance)} ${currency}`,
        left,
        y,
      );
      y += 6;
    }
    pdf.setFont("helvetica", "bold");
    [
      ["TYPE", 12],
      ["DATE", 23],
      ["NUMBER", 44],
      ["MEMO", 82],
      ["AGING", 137],
      ["AMOUNT", 168],
      ["BALANCE", 198],
    ].forEach(([s, x]) =>
      text(s, x, y, x >= 137 ? { align: "right" } : undefined),
    );
    y += 2;
    line();
    y += 5;
  };
  const ensure = (height) => {
    if (y + height > bottom) {
      pdf.addPage();
      header();
      return true;
    }
    return false;
  };
  const heading = (s, size = 9) => {
    const lines = pdf.splitTextToSize(String(s), 180);
    ensure(lines.length * 4 + 8);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(size);
    text(lines.join("\n"), left, y);
    y += lines.length * 4 + 2;
  };
  const totals = (name, amount, balance) => {
    ensure(13);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    text(name, left, y);
    if (amount !== null) text(money(amount), 168, y, { align: "right" });
    text(money(balance), 198, y, { align: "right" });
    y += 7;
  };
  header();
  const sections = combined
    ? [...new Set(rows.map((r) => r.salesperson))].sort().map((name) => ({
        name,
        rows: rows.filter((r) => r.salesperson === name),
      }))
    : [{ name: "", rows }];
  sections.forEach((section, index) => {
    currentPerson = section.name;
    if (index) {
      pdf.addPage();
      header();
    }
    if (section.name) heading(`SALESPERSON: ${section.name}`, 10);
    for (const territory of outstandingGroups(section.rows)) {
      ensure(35);
      heading(territory.name.toUpperCase());
      for (const customer of territory.customers) {
        ensure(22);
        heading(customer.name);
        for (const row of customer.rows) {
          pdf.setFont("helvetica", "normal");
          pdf.setFontSize(7);
          const number = pdf.splitTextToSize(row.number, 36),
            memo = pdf.splitTextToSize(row.memo || "", 49);
          if (
            ensure(
              Math.min(Math.max(number.length, memo.length, 1) * 3.5 + 9, 25),
            )
          ) {
            heading(`${customer.name} (continued)`);
            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(7);
          }
          let offset = 0;
          const length = Math.max(number.length, memo.length, 1);
          while (offset < length) {
            const count = Math.max(1, Math.floor((bottom - y - 3) / 3.5));
            text(offset ? "..." : row.type, 12, y);
            if (!offset) {
              text(row.date, 23, y);
              text(row.aging, 137, y, { align: "right" });
              text(money(row.amount), 168, y, { align: "right" });
              text(money(row.balance), 198, y, { align: "right" });
            }
            text(number.slice(offset, offset + count).join("\n"), 44, y);
            text(memo.slice(offset, offset + count).join("\n"), 82, y);
            y += Math.min(count, length - offset) * 3.5 + 2;
            offset += count;
            if (offset < length) {
              pdf.addPage();
              header();
              heading(`${customer.name} (continued)`);
              pdf.setFont("helvetica", "normal");
              pdf.setFontSize(7);
            }
          }
        }
        totals("Customer total", customer.amount, customer.balance);
      }
      totals(`${territory.name} total`, null, territory.balance);
    }
    if (section.name)
      totals("Salesperson total", null, outstandingTotal(section.rows));
  });
  totals("GRAND TOTAL", null, outstandingTotal(rows));
  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    pdf.setPage(i);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    text(
      `Generated ${generatedAt.toISOString().slice(0, 10)} | ESAFE Reports`,
      left,
      289,
    );
    text(`Page ${i} of ${pages}`, right, 289, { align: "right" });
  }
  return pdf;
}
