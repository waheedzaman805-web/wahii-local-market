const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

const dialog = document.getElementById("authDialog");
const title = document.getElementById("authTitle");
const message = document.getElementById("authMessage");
const form = document.getElementById("authForm");
const submit = document.getElementById("authSubmit");
const switchText = document.getElementById("authSwitchText");
const switchButton = document.getElementById("switchAuthMode");
const headerActions = document.getElementById("headerActions");
let authMode = "signin";
let supabase = null;

if (window.supabase?.createClient && window.WAHII_SUPABASE_URL && window.WAHII_SUPABASE_PUBLISHABLE_KEY) {
  supabase = window.supabase.createClient(
    window.WAHII_SUPABASE_URL,
    window.WAHII_SUPABASE_PUBLISHABLE_KEY
  );
}

function setMessage(text, isError = false) {
  if (!message) return;
  message.textContent = text;
  message.classList.toggle("error-message", isError);
}

function setAuthMode(mode) {
  authMode = mode;
  if (title) title.textContent = mode === "signup" ? "Create your account" : "Sign in";
  if (submit) submit.textContent = mode === "signup" ? "Create account" : "Sign in";
  if (switchText) switchText.firstChild.textContent = mode === "signup" ? "Already have an account? " : "New to WAHII? ";
  if (switchButton) switchButton.textContent = mode === "signup" ? "Sign in" : "Create an account";
  const password = document.getElementById("authPassword");
  if (password) password.autocomplete = mode === "signup" ? "new-password" : "current-password";
  setMessage(mode === "signup" ? "Create an account with your email and a password." : "Sign in to your WAHII account.");
}

function openDialog(mode = "signin") {
  if (!dialog) return;
  setAuthMode(mode);
  if (!supabase) setMessage("Authentication could not load. Check your internet connection and refresh the page.", true);
  if (typeof dialog.showModal === "function") dialog.showModal();
}
document.getElementById("signInButton")?.addEventListener("click", () => openDialog("signin"));
document.getElementById("openShopButton")?.addEventListener("click", () => openDialog("signup"));
document.getElementById("sellerBannerButton")?.addEventListener("click", () => openDialog("signup"));
document.getElementById("closeDialogButton")?.addEventListener("click", () => dialog?.close());
switchButton?.addEventListener("click", () => setAuthMode(authMode === "signin" ? "signup" : "signin"));

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabase) {
    setMessage("Authentication service is not available. Refresh the page and try again.", true);
    return;
  }
  const email = document.getElementById("authEmail")?.value.trim();
  const password = document.getElementById("authPassword")?.value;
  if (!email || !password || password.length < 6) {
    setMessage("Enter a valid email and a password with at least 6 characters.", true);
    return;
  }
  if (submit) {
    submit.disabled = true;
    submit.textContent = authMode === "signup" ? "Creating account..." : "Signing in...";
  }
  try {
    const result = authMode === "signup"
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    if (result.error) throw result.error;
    if (authMode === "signup" && !result.data.session) {
      setMessage("Account created. Check your email for the confirmation link, then return here to sign in.");
      form.reset();
    } else {
      setMessage("You are signed in successfully.");
      form.reset();
      await refreshAccount();
      setTimeout(() => dialog?.close(), 700);
    }
  } catch (error) {
    setMessage(error.message || "Something went wrong. Please try again.", true);
  } finally {
    if (submit) {
      submit.disabled = false;
      submit.textContent = authMode === "signup" ? "Create account" : "Sign in";
    }
  }
});

async function refreshAccount() {
  if (!supabase || !headerActions) return;
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  headerActions.replaceChildren();
  if (user) {
    const account = document.createElement("span");
    account.className = "signed-in-label";
    account.textContent = user.email || "Signed in";
    const shopButton = document.createElement("button");
    shopButton.className = "button button-primary";
    shopButton.type = "button";
    shopButton.textContent = "My account";
    shopButton.addEventListener("click", () => {
      if (dialog && title) {
        title.textContent = "Your account";
        setMessage(user.email || "You are signed in.");
        form?.classList.add("hidden");
        switchText?.classList.add("hidden");
        const close = document.getElementById("closeDialogButton");
        if (close) close.textContent = "Close";
        dialog.showModal();
      }
    });
    const signOut = document.createElement("button");
    signOut.className = "button button-light";
    signOut.type = "button";
    signOut.textContent = "Sign out";
    signOut.addEventListener("click", async () => {
      const { error } = await supabase.auth.signOut();
      if (error) alert(error.message);
      else window.location.reload();
    });
    headerActions.append(account, shopButton, signOut);
  } else {
    const signIn = document.createElement("button");
    signIn.className = "button button-light";
    signIn.type = "button";
    signIn.id = "signInButton";
    signIn.textContent = "Sign in";
    signIn.addEventListener("click", () => openDialog("signin"));
    const openShop = document.createElement("button");
    openShop.className = "button button-primary";
    openShop.type = "button";
    openShop.textContent = "Open your shop";
    openShop.addEventListener("click", () => openDialog("signup"));
    headerActions.append(signIn, openShop);
  }
}
supabase?.auth.onAuthStateChange(() => refreshAccount());
refreshAccount();

const menuToggle = document.getElementById("menuToggle");
menuToggle?.addEventListener("click", () => {
  const header = document.querySelector(".site-header");
  const isOpen = header?.classList.toggle("nav-open");
  menuToggle.setAttribute("aria-expanded", String(Boolean(isOpen)));
});

// Marketplace search: products and shops are loaded from the public Supabase tables.
const productInput = document.getElementById("productSearchInput");
const shopInput = document.getElementById("shopSearchInput");
const productResults = document.getElementById("productResults");
const shopResults = document.getElementById("shopResults");
const alphabetPicker = document.getElementById("alphabetPicker");
let marketplaceProducts = [];
let marketplaceShops = [];
let activeShopId = null;

const valueOf = (row, keys, fallback = "") => {
  for (const key of keys) if (row?.[key] !== undefined && row[key] !== null && row[key] !== "") return row[key];
  return fallback;
};
const safeText = (value) => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const productName = p => valueOf(p, ["product_name","name","title","product_title"], "Unnamed product");
const shopName = s => valueOf(s, ["shop_name","name","title"], "Local shop");
const productShopId = p => valueOf(p, ["shop_id","store_id"]);
const shopId = s => valueOf(s, ["id","shop_id"]);
const productPrice = p => valueOf(p, ["price","selling_price","product_price"], "");
const productImage = p => valueOf(p, ["image_url","image","photo_url","product_image","image_path"], "");

function renderProducts(target, list) {
  if (!target) return;
  if (!list.length) {
    target.innerHTML = '<p class="results-note">No matching products found. Try another name or letter.</p>';
    return;
  }
  target.innerHTML = '<div class="market-card-grid">' + list.map(p => {
    const image = productImage(p);
    const price = productPrice(p);
    const seller = marketplaceShops.find(s => String(shopId(s)) === String(productShopId(p)));
    return '<article class="market-product-card">' +
      (image ? '<img src="' + safeText(image) + '" alt="' + safeText(productName(p)) + '" loading="lazy">' : '<div class="product-image-placeholder">WAHII</div>') +
      '<div class="market-card-copy"><h3>' + safeText(productName(p)) + '</h3>' +
      (price !== "" ? '<p class="product-price">Rs. ' + safeText(price) + '</p>' : '') +
      (seller ? '<p class="product-seller">' + safeText(shopName(seller)) + '</p>' : '') +
      '</div></article>';
  }).join("") + '</div>';
}
function renderShops(list) {
  if (!shopResults) return;
  if (!list.length) {
    shopResults.innerHTML = '<p class="results-note">No shops found. Check the spelling and try again.</p>';
    return;
  }
  shopResults.innerHTML = '<div class="shop-result-list">' + list.map(s =>
    '<button class="shop-result-card" type="button" data-shop-id="' + safeText(shopId(s)) + '">' +
    '<span class="shop-result-icon">店</span><span><strong>' + safeText(shopName(s)) + '</strong><small>View shop products</small></span><span class="shop-result-arrow">→</span></button>'
  ).join("") + '</div>';
  shopResults.querySelectorAll("[data-shop-id]").forEach(button => button.addEventListener("click", () => {
    activeShopId = button.dataset.shopId;
    const shop = marketplaceShops.find(s => String(shopId(s)) === String(activeShopId));
    if (productInput) productInput.value = "";
    if (productResults) productResults.innerHTML = '<h3 class="selected-shop-heading">' + safeText(shopName(shop || {})) + ' — Products</h3>';
    const products = marketplaceProducts.filter(p => String(productShopId(p)) === String(activeShopId));
    renderProducts(productResults, products);
    document.getElementById("marketSearch")?.scrollIntoView({behavior:"smooth",block:"start"});
  }));
}
function filterProducts() {
  activeShopId = null;
  const query = (productInput?.value || "").trim().toLocaleLowerCase();
  const matches = marketplaceProducts.filter(p => productName(p).toLocaleLowerCase().startsWith(query));
  renderProducts(productResults, matches);
  const status = document.getElementById("searchStatus");
  if (status) status.textContent = query ? matches.length + " matching products" : "All products from local shops";
}
function filterShops() {
  const query = (shopInput?.value || "").trim().toLocaleLowerCase();
  renderShops(marketplaceShops.filter(s => shopName(s).toLocaleLowerCase().includes(query)));
}
function setProductLetter(letter) {
  if (productInput) productInput.value = letter;
  alphabetPicker?.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.textContent === letter));
  filterProducts();
  productInput?.focus();
}
if (alphabetPicker) {
  alphabetPicker.innerHTML = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(letter =>
    '<button type="button" aria-label="Products starting with ' + letter + '">' + letter + '</button>'
  ).join("");
  alphabetPicker.querySelectorAll("button").forEach(button => button.addEventListener("click", () => setProductLetter(button.textContent)));
}
productInput?.addEventListener("input", () => {
  alphabetPicker?.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.textContent === productInput.value.trim().charAt(0).toUpperCase()));
  filterProducts();
});
shopInput?.addEventListener("input", filterShops);
document.getElementById("clearProductSearch")?.addEventListener("click", () => {
  if (productInput) productInput.value = "";
  alphabetPicker?.querySelectorAll("button").forEach(b => b.classList.remove("active"));
  filterProducts();
});
document.getElementById("clearShopSearch")?.addEventListener("click", () => {
  if (shopInput) shopInput.value = "";
  filterShops();
});

async function loadMarketplace() {
  if (!supabase) {
    if (productResults) productResults.innerHTML = '<p class="results-note">Marketplace data is temporarily unavailable. Please refresh and try again.</p>';
    return;
  }
  const [productsResponse, shopsResponse] = await Promise.all([
    supabase.from("products").select("*"),
    supabase.from("shops").select("*")
  ]);
  if (productsResponse.error || shopsResponse.error) {
    const error = productsResponse.error || shopsResponse.error;
    if (productResults) productResults.innerHTML = '<p class="results-note">Could not load marketplace data: ' + safeText(error.message) + '</p>';
    const empty = document.querySelector(".empty-market");
    if (empty) empty.innerHTML = '<div class="empty-icon">✦</div><h3>Products will appear here</h3><p>Marketplace data could not be loaded. Please check the public read permissions in Supabase.</p>';
    return;
  }
  marketplaceProducts = productsResponse.data || [];
  marketplaceShops = shopsResponse.data || [];
  filterProducts();
  filterShops();
  const empty = document.querySelector(".empty-market");
  if (empty) {
    empty.innerHTML = '<div class="section-heading"><div><span class="eyebrow">LATEST ARRIVALS</span><h2>All Products</h2></div><span class="muted">' + marketplaceProducts.length + ' products</span></div><div id="homepageProductGrid"></div>';
    renderProducts(document.getElementById("homepageProductGrid"), marketplaceProducts);
  }
}
loadMarketplace().catch(error => {
  console.error("Marketplace loading failed:", error);
  if (productResults) productResults.innerHTML = '<p class="results-note">Unable to load products right now.</p>';
});
