frappe.pages["esafe-reports"].on_page_load = function (wrapper) {
  const page = frappe.ui.make_app_page({
    parent: wrapper,
    title: "ESAFE Reports",
    single_column: true,
  });
  const card = document.createElement("section");
  card.style.cssText = "padding:32px;max-width:680px;line-height:1.7";
  const heading = document.createElement("h2");
  heading.textContent = "Open your report workspace";
  const message = document.createElement("p");
  message.textContent =
    "ESAFE Reports opens in its own full-page workspace for spreadsheet and mobile views.";
  const link = document.createElement("a");
  link.href = "/esafe-reports?v=0.2.1";
  link.className = "btn btn-primary";
  link.textContent = "Open ESAFE Reports";
  card.append(heading, message, link);
  page.main.empty().append(card);
};

frappe.pages["esafe-reports"].on_page_show = function () {
  // Full-page apps avoid nested navigation and iframe/CSP restrictions.
  window.location.assign("/esafe-reports?v=0.2.1");
};
