const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

const dialog = document.getElementById("authDialog");
const title = document.getElementById("authTitle");
const openDialog = (heading) => {
  if (!dialog) return;
  if (title) title.textContent = heading;
  if (typeof dialog.showModal === "function") dialog.showModal();
};
document.getElementById("signInButton")?.addEventListener("click", () => openDialog("Sign in"));
document.getElementById("openShopButton")?.addEventListener("click", () => openDialog("Create your seller account"));
document.getElementById("sellerBannerButton")?.addEventListener("click", () => openDialog("Become a seller"));
document.getElementById("closeDialogButton")?.addEventListener("click", () => dialog?.close());

const menuToggle = document.getElementById("menuToggle");
menuToggle?.addEventListener("click", () => {
  const header = document.querySelector(".site-header");
  const isOpen = header?.classList.toggle("nav-open");
  menuToggle.setAttribute("aria-expanded", String(Boolean(isOpen)));
});

document.getElementById("searchForm")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.getElementById("searchInput");
  const status = document.getElementById("searchStatus");
  if (status) status.textContent = input?.value.trim()
    ? "Product search will be available when the marketplace database is connected."
    : "Enter a product or shop name to search.";
});