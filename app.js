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
let authMode = window.WAHII_AUTH_MODE || "signin";
let supabase = null;

if (window.supabase?.createClient && window.WAHII_SUPABASE_URL && window.WAHII_SUPABASE_PUBLISHABLE_KEY) {
  supabase = window.supabase.createClient(
    window.WAHII_SUPABASE_URL,
    window.WAHII_SUPABASE_PUBLISHABLE_KEY,
    { auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true, flowType: "pkce" } }
  );
}

function setMessage(text, isError = false) {
  if (!message) return;
  message.textContent = text;
  message.classList.toggle("error-message", isError);
}

function setAuthMode(mode) {
  authMode = mode;
  window.WAHII_AUTH_MODE = mode;
  if (title) title.textContent = mode === "signup" ? "Create your account" : "Sign in";
  if (submit) submit.textContent = mode === "signup" ? "Create account" : "Sign in";
  const switchPrefix = document.getElementById("authSwitchPrefix");
  if (switchPrefix) switchPrefix.textContent = mode === "signup" ? "Already have an account? " : "New to WAHII? ";
  if (switchButton) switchButton.textContent = mode === "signup" ? "Sign in" : "Create an account";
  const password = document.getElementById("authPassword");
  if (password) password.autocomplete = mode === "signup" ? "new-password" : "current-password";
  const signupDetails = document.getElementById("signupDetails");
  const signupName = document.getElementById("signupName");
  const signupUsername = document.getElementById("signupUsername");
  if (signupDetails) signupDetails.classList.toggle("hidden", mode !== "signup");
  if (signupName) signupName.required = mode === "signup";
  if (signupUsername) signupUsername.required = mode === "signup";
  setMessage(mode === "signup" ? "Enter your name, username, email and password to create your account." : "Sign in to your WAHII account.");
}

function openDialog(mode = "signin") {
  if (!dialog) return;
  setAuthMode(mode);
  if (!supabase) setMessage("Authentication could not load. Check your internet connection and refresh the page.", true);
  if (!dialog.open && typeof dialog.showModal === "function") dialog.showModal();
}
document.getElementById("sellerBannerButton")?.addEventListener("click", () => currentUser ? openSellerDashboard() : openDialog("signup"));
// Keep the form state synchronized with the visible sign-in / sign-up mode.
window.addEventListener("wahii:authmodechange", () => {
  setAuthMode(window.WAHII_AUTH_MODE === "signup" ? "signup" : "signin");
});
switchButton?.addEventListener("click", () => {
  setAuthMode(authMode === "signup" ? "signin" : "signup");
});

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  authMode = window.WAHII_AUTH_MODE === "signup" ? "signup" : "signin";

  if (!supabase) {
    setMessage("Authentication service did not load. Check your internet connection, then refresh the page.", true);
    return;
  }

  const fullName = document.getElementById("signupName")?.value.trim() || "";
  const username = document.getElementById("signupUsername")?.value.trim().toLowerCase() || "";
  const email = document.getElementById("authEmail")?.value.trim();
  const password = document.getElementById("authPassword")?.value || "";

  if (authMode === "signup" && (fullName.length < 2 || !/^[a-z0-9_]{3,20}$/.test(username))) {
    setMessage("Enter your full name and a username (3–20 letters, numbers or underscores).", true);
    return;
  }
  if (!email || !password || password.length < 6) {
    setMessage("Enter a valid email and a password with at least 6 characters.", true);
    return;
  }

  if (submit) {
    submit.disabled = true;
    submit.textContent = authMode === "signup" ? "Creating account..." : "Signing in...";
  }

  try {
    const isSignup = authMode === "signup";
    const result = isSignup
      ? await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName, username },
            emailRedirectTo: window.location.origin + window.location.pathname
          }
        })
      : await supabase.auth.signInWithPassword({ email, password });

    if (result.error) throw result.error;

    const authUser = result.data?.user;
    if (isSignup && authUser?.identities && authUser.identities.length === 0) {
      form.reset();
      setAuthMode("signin");
      document.getElementById("authEmail").value = email;
      setMessage("An account with this email may already exist. Please sign in instead, or use another email address.");
      return;
    }

    if (isSignup && !authUser?.email_confirmed_at) {
      if (result.data?.session) await supabase.auth.signOut();
      form.reset();
      document.getElementById("authEmail").value = email;
      setAuthMode("signin");
      setMessage("Your account has been created. A verification email has been requested for " + email + ". Open that email and click its confirmation link. After verification, return here and sign in.");
      return;
    }

    if (!authUser?.email_confirmed_at) {
      await supabase.auth.signOut();
      throw new Error("Please verify your email address using the confirmation link before signing in.");
    }

    await refreshAccount();
    if (!currentUser || !currentUser.email_confirmed_at) {
      await supabase.auth.signOut();
      throw new Error("Your email must be verified before you can open the marketplace.");
    }

    form.reset();
    setAuthMode("signin");
    if (dialog?.open) dialog.close();
    await loadMarketplace();
  } catch (error) {
    const detail = error?.message || "Something went wrong. Please try again.";
    if (/email not confirmed|email_not_confirmed/i.test(detail)) {
      setMessage("Your email is not verified yet. Open the confirmation email, click its link, then sign in again.", true);
    } else {
      setMessage(detail, true);
    }
  } finally {
    if (submit) {
      submit.disabled = false;
      submit.textContent = authMode === "signup" ? "Create account" : "Sign in";
    }
  }
});


let currentUser=null,currentShop=null;
const sellerDialog=document.getElementById("sellerDialog"),sellerPanel=document.getElementById("sellerPanel"),sellerTabs=document.getElementById("sellerTabs");
const accountDialog=document.getElementById("accountDialog");
async function refreshAccount(){
 const {data}=supabase?await supabase.auth.getSession():{data:{session:null}};
 currentUser=data.session?.user||null;
 document.body.classList.toggle("auth-required",!currentUser);
 if(!headerActions)return;
 headerActions.replaceChildren();
 if(!currentUser){
   const login=document.createElement("button");
   login.type="button"; login.className="button button-light"; login.textContent="Log in";
   login.addEventListener("click",()=>openDialog("signin"));
   const signup=document.createElement("button");
   signup.type="button"; signup.className="button button-primary"; signup.textContent="Create Account";
   signup.addEventListener("click",()=>openDialog("signup"));
   headerActions.append(login,signup);
 }else{
   const account=document.createElement("button");
   account.type="button"; account.className="button button-light";
   account.textContent=(currentUser.user_metadata?.full_name||"My Account");
   account.addEventListener("click",()=>document.getElementById("menuMyAccount")?.click());
   headerActions.append(account);
 }
}
document.getElementById("closeSellerDialog")?.addEventListener("click",()=>sellerDialog.close());
document.getElementById("closeAccountDialog")?.addEventListener("click",()=>accountDialog.close());
document.getElementById("accountSignOut")?.addEventListener("click",async()=>{
 if(!supabase)return;
 const result=await supabase.auth.signOut();
 if(result.error){alert(result.error.message);return;}
 accountDialog.close();
 sellerDialog?.close();
 await refreshAccount();
 openDialog("signin");
});
document.getElementById("menuMyAccount")?.addEventListener("click",()=>{
 const meta=currentUser?.user_metadata||{};
 document.getElementById("accountName").textContent=meta.full_name||"WAHII Member";
 document.getElementById("accountUsername").textContent=meta.username?"@"+meta.username:"";
 document.getElementById("accountEmail").textContent=currentUser?.email||"";
 document.getElementById("accountStatus").textContent=currentUser?.email_confirmed_at?"Email verified":"Email verification pending";
 if(accountDialog&&!accountDialog.open)accountDialog.showModal();
 closeMenu();
});
document.getElementById("menuShop")?.addEventListener("click",()=>{
 closeMenu();
 if(currentUser)openSellerDashboard();else openDialog("signin");
});
document.getElementById("menuMyShop")?.addEventListener("click",()=>{
 closeMenu();
 if(currentUser)openSellerDashboard();else openDialog("signin");
});
document.getElementById("menuLogout")?.addEventListener("click",async()=>{
 closeMenu();
 if(!supabase)return;
 const result=await supabase.auth.signOut();
 if(result.error){alert(result.error.message);return;}
 if(accountDialog?.open)accountDialog.close();
 if(sellerDialog?.open)sellerDialog.close();
 await refreshAccount();
 openDialog("signin");
});
async function openSellerDashboard(){
 if(!currentUser){openDialog("signin");return;}
 document.getElementById("sellerUserEmail").textContent=currentUser.email||"";
 if(!sellerDialog.open)sellerDialog.showModal();
 sellerPanel.textContent="Loading...";
 const r=await supabase.from("shops").select("*").eq("owner_id",currentUser.id).maybeSingle();
 if(r.error){sellerPanel.textContent=r.error.message;return;}
 currentShop=r.data;
 drawSellerTabs(currentShop?"shop":"create");
}
function closeMenu(){
 siteHeader?.classList.remove("nav-open");
 menuToggle?.setAttribute("aria-expanded","false");
 menuToggle?.setAttribute("aria-label","Open menu");
}
function createShopForm(){
 sellerPanel.innerHTML='<h3>Create your shop</h3><form id="createShopForm" class="seller-form"><label>Shop name *<input name="shop_name" required></label><label>City / Location<input name="city"></label><label>Your WhatsApp number *<input name="whatsapp" type="tel" required placeholder="923xxxxxxxxx"></label><label>Description<textarea name="description"></textarea></label><button class="button button-primary">Create Shop</button><p id="sellerMsg"></p></form>';
 document.getElementById("createShopForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget),name=String(f.get("shop_name")).trim(),slug=name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"-"+currentUser.id.slice(0,6);const btn=e.currentTarget.querySelector("button");btn.disabled=true;
 const r=await supabase.from("shops").insert({owner_id:currentUser.id,shop_name:name,slug,city:String(f.get("city")||"").trim()||null,whatsapp:String(f.get("whatsapp")).replace(/[^0-9]/g,""),description:String(f.get("description")||"").trim()||null}).select("*").single();btn.disabled=false;
 if(r.error){document.getElementById("sellerMsg").textContent=r.error.message;return;}currentShop=r.data;drawSellerTabs("shop");};
}
function addProductForm(){
 sellerPanel.innerHTML='<h3>Add Product</h3><form id="addProductForm" class="seller-form"><label>Product name *<input name="name" required></label><label>Price *<input name="price" type="number" min="0" step="0.01" required></label><label>Old price<input name="old_price" type="number" min="0" step="0.01"></label><label>Image *<input name="image" type="file" accept="image/*" required></label><label>Category<input name="categories"></label><label>Brand<input name="brand"></label><label>Color<input name="color"></label><label>Size<input name="size"></label><label>Features<input name="features"></label><label>Description<textarea name="description"></textarea></label><button class="button button-primary">Upload Product</button><p id="sellerMsg"></p></form>';
 document.getElementById("addProductForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget),file=f.get("image"),msg=document.getElementById("sellerMsg"),btn=e.currentTarget.querySelector("button");if(!file||!file.size){msg.textContent="Choose an image.";return;}if(file.size>500*1024){msg.textContent="Image must be 500 KB or smaller.";return;}btn.disabled=true;btn.textContent="Uploading...";
 const ext=(file.name.split(".").pop()||"jpg").replace(/[^a-z0-9]/gi,""),path=currentUser.id+"/"+crypto.randomUUID()+"."+ext;
 const up=await supabase.storage.from("product-images").upload(path,file,{contentType:file.type});if(up.error){msg.textContent="Image upload failed: "+up.error.message;btn.disabled=false;btn.textContent="Upload Product";return;}
 const url=supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
 const row={shop_id:currentShop.id,name:String(f.get("name")).trim(),price:Number(f.get("price")),image_url:url,old_price:f.get("old_price")?Number(f.get("old_price")):null,categories:String(f.get("categories")||"").trim()||null,brand:String(f.get("brand")||"").trim()||null,color:String(f.get("color")||"").trim()||null,size:String(f.get("size")||"").trim()||null,features:String(f.get("features")||"").trim()||null,description:String(f.get("description")||"").trim()||null};
 const saved=await supabase.from("products").insert(row);btn.disabled=false;btn.textContent="Upload Product";if(saved.error){msg.textContent="Product save failed: "+saved.error.message;return;}e.currentTarget.reset();msg.textContent="Product uploaded.";loadMarketplace();};
}
async function myProducts(){
 sellerPanel.innerHTML="<h3>My Products</h3><p>Loading...</p>";const r=await supabase.from("products").select("*").eq("shop_id",currentShop.id).order("created_at",{ascending:false});
 if(r.error){sellerPanel.textContent=r.error.message;return;}if(!r.data.length){sellerPanel.innerHTML="<h3>My Products</h3><p>You have not added products yet.</p>";return;}
 sellerPanel.innerHTML="<h3>My Products ("+r.data.length+")</h3>"+r.data.map(p=>'<div class="seller-product-row">'+(p.image_url?'<img src="'+safeText(p.image_url)+'">':"")+'<span>'+safeText(p.name)+" — Rs. "+safeText(p.price)+'</span></div>').join("");
}

supabase?.auth.onAuthStateChange((event, session) => {
 currentUser = session?.user || null;
 document.body.classList.toggle("auth-required", !currentUser);
 if (currentUser && (event === "SIGNED_IN" || event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED")) {
   if (dialog?.open) dialog.close();
   setTimeout(() => loadMarketplace().catch(error => console.error("Marketplace loading failed:", error)), 0);
 } else if (!currentUser) {
   if (sellerDialog?.open) sellerDialog.close();
   if (accountDialog?.open) accountDialog.close();
   if (dialog && !dialog.open) openDialog("signin");
 }
});
(async () => {
  try {
    // Supabase completes the email-confirmation redirect during client initialization.
    // Re-read the session after initialization so a verified user lands on the homepage.
    await supabase?.auth.getSession();
    await refreshAccount();
    if (!currentUser) openDialog("signin");
    else {
      if (dialog?.open) dialog.close();
      loadMarketplace().catch(error => console.error("Marketplace loading failed:", error));
    }
  } catch (error) {
    console.error("WAHII authentication initialization failed:", error);
    openDialog("signin");
    setMessage("We could not restore your account session. Please refresh the page and sign in again. " + (error.message || ""), true);
  }
})();

// Some mobile browsers restore the page after opening an email link without a full reload.
window.addEventListener("pageshow", async () => {
  try {
    await refreshAccount();
    if (currentUser) {
      if (dialog?.open) dialog.close();
      loadMarketplace().catch(error => console.error("Marketplace loading failed:", error));
    }
  } catch (error) {
    console.error("WAHII session restore failed:", error);
  }
});

const menuToggle = document.getElementById("menuToggle");
const siteHeader = document.querySelector(".site-header");
menuToggle?.addEventListener("click", () => {
  const isOpen = siteHeader?.classList.toggle("nav-open");
  menuToggle.setAttribute("aria-expanded", String(Boolean(isOpen)));
  menuToggle.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
});
document.querySelectorAll("#mainNav a").forEach(link => link.addEventListener("click", () => {
  closeMenu();
}));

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
      '<button type="button" class="button button-primary full-width buy-now-button" data-buy-product="' + safeText(p.id || "") + '">Buy Now</button>' +
      '</div></article>';
  }).join("") + '</div>';
  target.querySelectorAll("[data-buy-product]").forEach(button => button.addEventListener("click", async () => {
    const product = list.find(item => String(item.id || "") === String(button.dataset.buyProduct));
    if (!product) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      openDialog("signin");
      setMessage("Please sign in or create an account before buying. After signing in, tap Buy Now again.");
      return;
    }
    const seller = marketplaceShops.find(s => String(shopId(s)) === String(productShopId(product)));
    const phone = String(seller?.whatsapp || "").replace(/[^0-9]/g, "");
    if (!phone) {
      alert("This seller has not added a WhatsApp number yet.");
      return;
    }
    const message = "Hello, I want to buy " + productName(product) + (productPrice(product) !== "" ? " (Rs. " + productPrice(product) + ")" : "") + ".";
    window.open("https://wa.me/" + phone + "?text=" + encodeURIComponent(message), "_blank", "noopener");
  }));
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
