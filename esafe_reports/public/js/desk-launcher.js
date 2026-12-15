// Page scripts are cached independently of assets by some Frappe 16 versions.
// Never clear unrelated pages or the user's report/template preferences.
(() => {
  try {
    window.localStorage.removeItem("_page:esafe-reports");
  } catch (_) {
    // Desk still opens correctly when browser storage is unavailable.
  }
})();
