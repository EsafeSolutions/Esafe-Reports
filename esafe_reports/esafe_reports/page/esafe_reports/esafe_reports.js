frappe.pages["esafe-reports"].on_page_load = function(wrapper) {
  const page = frappe.ui.make_app_page({parent: wrapper, title: "ESAFE Reports", single_column: true});
  const frame = document.createElement("iframe");
  frame.src = "/esafe-reports";
  frame.title = "ESAFE Reports workspace";
  frame.style.cssText = "width:100%;height:calc(100vh - 150px);border:0;min-height:600px;";
  page.main.empty().append(frame);
};
