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

document.getElementById("searchForm")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.getElementById("searchInput");
  const status = document.getElementById("searchStatus");
  if (status) status.textContent = input?.value.trim()
    ? "Product and shop search will be connected to the marketplace in the next step."
    : "Enter a product or shop name to search.";
});
