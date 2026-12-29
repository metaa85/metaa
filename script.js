var SUPERADMIN_ID = "MEGNEXAVIER";
var SUPERADMIN_PASS = "deputedepute";
var STORAGE_KEY = "metaa_gestion_db_v9";
var MONTH_NAMES = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

var db = null;
try {
  db = JSON.parse(localStorage.getItem(STORAGE_KEY));
} catch (e) {
  db = null;
}

if (!db || !db.accounts) {
  db = {
    accounts: {
      "metaa.gestion@gmail.com": {
        shop: "META'A Démo",
        email: "metaa.gestion@gmail.com",
        pins: { caissiere: "1111", superviseur: "2222", proprietaire: "2410" },
        status: "actif",
        stock: [],
        sales: [],
        debts: [],
        losses: []
      }
    }
  };
}

var currentSession = null;
var cart = [];

function saveDB() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function normalizeAccount(data, email) {
  var acc = Object.assign({
    shop: "META'A",
    email: email,
    pins: { caissiere: "1111", superviseur: "2222", proprietaire: "2410" },
    status: "actif",
    stock: [],
    sales: [],
    debts: [],
    losses: []
  }, data);
  if (!Array.isArray(acc.stock)) acc.stock = [];
  if (!Array.isArray(acc.sales)) acc.sales = [];
  if (!Array.isArray(acc.debts)) acc.debts = [];
  if (!Array.isArray(acc.losses)) acc.losses = [];
  acc.stock.forEach(function(p) {
    if (typeof p.minStock === "undefined") p.minStock = 5;
  });
  return acc;
}

function formatFCFA(val) {
  return Number(val || 0).toLocaleString("fr-FR") + " FCFA";
}

function parseDateFR(dateStr, isoStr) {
  if (isoStr) {
    var d = new Date(isoStr);
    if (!isNaN(d.getTime())) return d;
  }
  if (dateStr && dateStr.indexOf("/") !== -1) {
    var parts = dateStr.split("/");
    if (parts.length === 3) {
      return new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
    }
  }
  return new Date();
}

function printPDF() {
  var account = getActiveAccount();
  document.getElementById("pdf-shop-name").textContent = currentSession.isSuperAdmin ? "META'A — Administration Globale" : account.shop;
  document.getElementById("pdf-print-date").textContent = new Date().toLocaleString("fr-FR");
  document.getElementById("pdf-print-role").textContent = currentSession.role.toUpperCase();
  document.getElementById("pdf-print-email").textContent = currentSession.email;
  window.print();
}

function initBilanSelectors() {
  var monthSelect = document.getElementById("bilan-filter-month");
  var yearSelect = document.getElementById("bilan-filter-year");
  if (!monthSelect || !yearSelect) return;
  var now = new Date();
  var curMonth = now.getMonth();
  var curYear = now.getFullYear();

  monthSelect.innerHTML = MONTH_NAMES.map(function(name, idx) {
    return '<option value="' + idx + '"' + (idx === curMonth ? ' selected' : '') + '>' + name + '</option>';
  }).join("");

  var yearsHTML = "";
  for (var y = 2024; y <= curYear + 2; y++) {
    yearsHTML += '<option value="' + y + '"' + (y === curYear ? ' selected' : '') + '>' + y + '</option>';
  }
  yearSelect.innerHTML = yearsHTML;
}

function resetBilanPeriodToCurrent() {
  var now = new Date();
  document.getElementById("bilan-filter-month").value = now.getMonth();
  document.getElementById("bilan-filter-year").value = now.getFullYear();
  updateBilanPeriodView();
}

function updateBilanPeriodView() {
  if (!currentSession) return;
  renderBilanPeriodTables(getActiveAccount());
}

function switchAuthTab(tab) {
  var loginForm = document.getElementById("login-form");
  var regForm = document.getElementById("register-form");
  var btnLogin = document.getElementById("tab-login-btn");
  var btnReg = document.getElementById("tab-register-btn");

  if (tab === "login") {
    loginForm.classList.remove("hidden");
    regForm.classList.add("hidden");
    btnLogin.className = "btn-primary";
    btnReg.className = "btn-secondary";
  } else {
    loginForm.classList.add("hidden");
    regForm.classList.remove("hidden");
    btnLogin.className = "btn-secondary";
    btnReg.className = "btn-primary";
  }
}

function handleRegister(e) {
  if (e && e.preventDefault) e.preventDefault();
  var shop = document.getElementById("reg-shop").value.trim();
  var email = document.getElementById("reg-email").value.trim().toLowerCase();
  var p1 = document.getElementById("reg-pin-caissiere").value.trim();
  var p2 = document.getElementById("reg-pin-superviseur").value.trim();
  var p3 = document.getElementById("reg-pin-proprietaire").value.trim();

  if (!shop || !email || !p1 || !p2 || !p3) {
    alert("Veuillez remplir tous les champs.");
    return;
  }
  if (db.accounts[email]) {
    alert("Ce compte email existe déjà.");
    return;
  }

  db.accounts[email] = {
    shop: shop,
    email: email,
    pins: { caissiere: p1, superviseur: p2, proprietaire: p3 },
    status: "actif",
    stock: [],
    sales: [],
    debts: [],
    losses: []
  };
  saveDB();

  alert("Compte créé avec succès ! Vous pouvez maintenant vous connecter.");
  document.getElementById("login-email").value = email;
  switchAuthTab("login");
}

function handleLogin(e) {
  if (e && e.preventDefault) e.preventDefault();
  try {
    var identifier = document.getElementById("login-email").value.trim();
    var role = document.getElementById("login-role").value;
    var pin = document.getElementById("login-pin").value.trim();

    if (!identifier || !pin) {
      alert("Veuillez renseigner l'adresse email et le code PIN.");
      return;
    }

    if (role === "superadmin") {
      if (identifier.toUpperCase() === SUPERADMIN_ID && pin === SUPERADMIN_PASS) {
        currentSession = { email: "metaa.gestion@gmail.com", role: "superadmin", isSuperAdmin: true };
        openApp();
      } else {
        alert("Identifiant ou mot de passe Super-Admin incorrect.");
      }
      return;
    }

    var email = identifier.toLowerCase();
    var account = db.accounts[email];
    if (!account) {
      alert("Aucun établissement trouvé avec cette adresse email (" + email + ").");
      return;
    }
    if (account.status === "bloque") {
      alert("Accès suspendu pour cet établissement.");
      return;
    }
    if (account.pins[role] !== pin) {
      alert("Code PIN incorrect pour le profil sélectionné (" + role + ").");
      return;
    }

    currentSession = { email: email, role: role, isSuperAdmin: false };
    openApp();
  } catch (err) {
    alert("Erreur lors de l'ouverture de session : " + err.message);
  }
}

function quickSwitchRole(targetRole) {
  if (!currentSession || currentSession.isSuperAdmin) return;
  var account = db.accounts[currentSession.email];
  var enteredPin = prompt("Entrez le code PIN pour passer en mode " + targetRole.toUpperCase() + " :");
  if (enteredPin === null) return;
  if (account.pins[targetRole] === enteredPin.trim()) {
    currentSession.role = targetRole;
    applyPermissions();
    refreshAllUI();
  } else {
    alert("Code PIN incorrect.");
  }
}

function logout() {
  currentSession = null;
  cart = [];
  document.getElementById("login-pin").value = "";
  document.getElementById("app-screen").classList.add("hidden");
  document.getElementById("auth-screen").classList.remove("hidden");
}

function openApp() {
  document.getElementById("auth-screen").classList.add("hidden");
  document.getElementById("app-screen").classList.remove("hidden");
  initBilanSelectors();
  applyPermissions();
  refreshAllUI();
}

function applyPermissions() {
  var role = currentSession.role;
  var account = getActiveAccount();
  document.getElementById("session-shop-name").textContent = currentSession.isSuperAdmin ? "ADMINISTRATION GLOBALE" : account.shop;
  document.getElementById("session-role-label").textContent = role.toUpperCase();

  var navButtons = document.querySelectorAll("#main-nav button");
  navButtons.forEach(function(btn) {
    var tab = btn.dataset.tab;
    btn.classList.remove("hidden");
    if (role === "caissiere" && ["stock", "inventaire", "bilan", "superadmin"].indexOf(tab) !== -1) {
      btn.classList.add("hidden");
    } else if (role === "superviseur" && ["bilan", "superadmin"].indexOf(tab) !== -1) {
      btn.classList.add("hidden");
    } else if (role === "proprietaire" && tab === "superadmin") {
      btn.classList.add("hidden");
    }
  });

  var ownerBanner = document.getElementById("owner-stock-banner");
  if (ownerBanner) {
    if (role === "proprietaire" || role === "superadmin") {
      ownerBanner.classList.remove("hidden");
    } else {
      ownerBanner.classList.add("hidden");
    }
  }

  var firstVisibleTab = currentSession.isSuperAdmin
    ? document.getElementById("nav-superadmin")
    : document.querySelector("#main-nav button:not(.hidden)");
  if (firstVisibleTab) showSection(firstVisibleTab.dataset.tab, firstVisibleTab);
}

function showSection(sectionName, btnElement) {
  document.querySelectorAll(".app-section").forEach(function(sec) {
    sec.classList.add("hidden");
  });
  var target = document.getElementById("sec-" + sectionName);
  if (target) target.classList.remove("hidden");
  document.querySelectorAll("#main-nav button").forEach(function(b) {
    b.classList.remove("active");
  });
  if (btnElement) btnElement.classList.add("active");
}

function getActiveAccount() {
  if (!db.accounts[currentSession.email]) {
    db.accounts[currentSession.email] = normalizeAccount({}, currentSession.email);
  }
  db.accounts[currentSession.email] = normalizeAccount(db.accounts[currentSession.email], currentSession.email);
  return db.accounts[currentSession.email];
}

function addProduct() {
  var name = document.getElementById("new-prod-name").value.trim();
  var price = Number(document.getElementById("new-prod-price").value);
  var qty = Number(document.getElementById("new-prod-qty").value);
  var minStockInput = Number(document.getElementById("new-prod-min").value);
  var minStock = isNaN(minStockInput) || minStockInput < 0 ? 5 : minStockInput;

  if (!name || isNaN(price) || price < 0 || isNaN(qty) || qty < 0) {
    alert("Veuillez remplir correctement le nom, le prix et la quantité.");
    return;
  }

  var acc = getActiveAccount();
  acc.stock.push({ name: name, price: price, qty: qty, minStock: minStock });
  saveDB();

  document.getElementById("new-prod-name").value = "";
  document.getElementById("new-prod-price").value = "";
  document.getElementById("new-prod-qty").value = "";
  document.getElementById("new-prod-min").value = "5";
  refreshAllUI();
}

function openEditProduct(index) {
  var prod = getActiveAccount().stock[index];
  document.getElementById("edit-prod-index").value = index;
  document.getElementById("edit-prod-name").value = prod.name;
  document.getElementById("edit-prod-price").value = prod.price;
  document.getElementById("edit-prod-qty").value = prod.qty;
  document.getElementById("edit-prod-min").value = typeof prod.minStock !== "undefined" ? prod.minStock : 5;
  document.getElementById("edit-product-box").classList.remove("hidden");
}

function cancelProductEdit() {
  document.getElementById("edit-product-box").classList.add("hidden");
}

function saveProductEdit() {
  var index = Number(document.getElementById("edit-prod-index").value);
  var name = document.getElementById("edit-prod-name").value.trim();
  var price = Number(document.getElementById("edit-prod-price").value);
  var qty = Number(document.getElementById("edit-prod-qty").value);
  var minStock = Number(document.getElementById("edit-prod-min").value);

  if (!name || isNaN(price) || isNaN(qty)) return;
  var acc = getActiveAccount();
  acc.stock[index] = {
    name: name,
    price: price,
    qty: qty,
    minStock: isNaN(minStock) || minStock < 0 ? 5 : minStock
  };
  saveDB();
  cancelProductEdit();
  refreshAllUI();
}

function deleteProduct(index) {
  if (!confirm("Supprimer ce produit du stock ?")) return;
  getActiveAccount().stock.splice(index, 1);
  saveDB();
  refreshAllUI();
}

function recordProductLoss() {
  var idx = document.getElementById("loss-product").value;
  var lossQty = Number(document.getElementById("loss-qty").value);
  var reason = document.getElementById("loss-reason").value;
  var acc = getActiveAccount();

  if (idx === "" || !acc.stock[idx]) {
    alert("Veuillez sélectionner un produit du stock.");
    return;
  }
  var prod = acc.stock[idx];
  if (isNaN(lossQty) || lossQty < 1) {
    alert("Veuillez saisir une quantité perdue valide.");
    return;
  }
  if (lossQty > prod.qty) {
    alert("La quantité perdue dépasse le stock disponible.");
    return;
  }

  prod.qty -= lossQty;
  var now = new Date();
  var lossValue = prod.price * lossQty;
  acc.losses.unshift({
    date: now.toLocaleDateString("fr-FR"),
    isoDate: now.toISOString(),
    productName: prod.name,
    qty: lossQty,
    unitPrice: prod.price,
    value: lossValue,
    reason: reason,
    profile: currentSession.role
  });

  saveDB();
  document.getElementById("loss-qty").value = 1;
  alert("Perte enregistrée : -" + lossQty + " " + prod.name + " (" + formatFCFA(lossValue) + ").");
  refreshAllUI();
}

function cancelProductLoss(lossIndex) {
  if (!confirm("Annuler cette perte et remettre la quantité en stock ?")) return;
  var acc = getActiveAccount();
  var loss = acc.losses[lossIndex];
  var prod = acc.stock.find(function(p) { return p.name === loss.productName; });
  if (prod) prod.qty += loss.qty;
  acc.losses.splice(lossIndex, 1);
  saveDB();
  refreshAllUI();
}

function updateInvDiff(index, theoretical, physicalVal) {
  var physical = Number(physicalVal) || 0;
  var diff = physical - theoretical;
  var cell = document.getElementById("inv-diff-" + index);
  cell.textContent = diff > 0 ? "+" + diff : diff;
  cell.style.color = diff === 0 ? "inherit" : "var(--danger)";
  cell.style.fontWeight = diff === 0 ? "normal" : "700";
}

function fillProductPrice() {
  var idx = document.getElementById("pos-product").value;
  var acc = getActiveAccount();
  if (idx !== "" && acc.stock[idx]) {
    document.getElementById("pos-price").value = acc.stock[idx].price;
  }
}

function toggleDebtFields() {
  var status = document.getElementById("pos-status").value;
  document.getElementById("payment-mode-group").style.display = status === "dette" ? "none" : "flex";
}

function addToCart() {
  var idx = document.getElementById("pos-product").value;
  var price = Number(document.getElementById("pos-price").value);
  var qty = Number(document.getElementById("pos-qty").value);
  var acc = getActiveAccount();

  if (idx === "" || !acc.stock[idx]) {
    alert("Sélectionnez un produit du stock.");
    return;
  }
  var prod = acc.stock[idx];
  if (isNaN(price) || price < 0 || isNaN(qty) || qty < 1) {
    alert("Prix ou quantité invalide.");
    return;
  }
  if (qty > prod.qty) {
    alert("Stock insuffisant (" + prod.qty + " disponibles).");
    return;
  }

  cart.push({ stockIndex: Number(idx), name: prod.name, price: price, qty: qty, subtotal: price * qty });
  document.getElementById("pos-qty").value = 1;
  renderCart();
}

function removeFromCart(i) {
  cart.splice(i, 1);
  renderCart();
}

function clearCart() {
  cart = [];
  renderCart();
}

function renderCart() {
  var tbody = document.getElementById("cart-tbody");
  if (cart.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-msg">Aucun produit ajouté à la facture en cours.</td></tr>';
    document.getElementById("cart-total").textContent = "0 FCFA";
    return;
  }
  var total = 0;
  tbody.innerHTML = cart.map(function(item, i) {
    total += item.subtotal;
    return '<tr><td>' + item.name + '</td><td>' + formatFCFA(item.price) + '</td><td>' + item.qty + '</td><td>' + formatFCFA(item.subtotal) + '</td><td class="no-print"><button type="button" class="btn-danger btn-sm" onclick="removeFromCart(' + i + ')">Retirer</button></td></tr>';
  }).join("");
  document.getElementById("cart-total").textContent = formatFCFA(total);
}

function validateInvoice() {
  if (cart.length === 0) {
    alert("Ajoutez au moins un produit à la facture.");
    return;
  }
  var status = document.getElementById("pos-status").value;
  var mode = document.getElementById("pos-mode").value;
  var client = document.getElementById("pos-client").value.trim() || "Client Comptoir";

  if (status === "dette" && !document.getElementById("pos-client").value.trim()) {
    alert("Le nom du client est obligatoire pour une facture en dette.");
    return;
  }

  var acc = getActiveAccount();
  var total = 0;
  var details = cart.map(function(item) {
    total += item.subtotal;
    if (acc.stock[item.stockIndex]) {
      acc.stock[item.stockIndex].qty = Math.max(0, acc.stock[item.stockIndex].qty - item.qty);
    }
    return item.name + " (x" + item.qty + ")";
  }).join(", ");

  var now = new Date();
  var ref = "FAC-" + Date.now().toString().slice(-6);
  var date = now.toLocaleDateString("fr-FR");

  acc.sales.unshift({
    date: date,
    isoDate: now.toISOString(),
    ref: ref,
    client: client,
    details: details,
    statusText: status === "paye" ? "Payé (" + mode + ")" : "En Dette",
    isPaid: status === "paye",
    total: total,
    profile: currentSession.role
  });

  if (status === "dette") {
    acc.debts.unshift({
      date: date,
      ref: ref,
      client: client,
      details: details,
      initial: total,
      remaining: total
    });
  }

  saveDB();
  clearCart();
  document.getElementById("pos-client").value = "";
  alert("Facture " + ref + " enregistrée !");
  refreshAllUI();
}

function settleDebt(index) {
  var acc = getActiveAccount();
  var debt = acc.debts[index];
  var amount = Number(prompt("Montant versé par " + debt.client + " (Reste : " + debt.remaining + " FCFA) :", debt.remaining));
  if (isNaN(amount) || amount <= 0) return;

  debt.remaining = Math.max(0, debt.remaining - amount);
  if (debt.remaining === 0) {
    acc.debts.splice(index, 1);
  }
  saveDB();
  refreshAllUI();
}

function renderBilanPeriodTables(acc) {
  var selectedMonth = Number(document.getElementById("bilan-filter-month").value);
  var selectedYear = Number(document.getElementById("bilan-filter-year").value);
  var periodLabel = MONTH_NAMES[selectedMonth] + " " + selectedYear;

  document.getElementById("bilan-daily-title").textContent = "1. Récapitulatif des Ventes par Jour (" + periodLabel + ")";
  document.getElementById("bilan-weekly-title").textContent = "2. Récapitulatif des Ventes par Semaine (" + periodLabel + ")";
  document.getElementById("bilan-monthly-title").textContent = "3. Récapitulatif des Ventes par Mois (Année " + selectedYear + ")";

  var dailyMap = {};
  acc.sales.forEach(function(s) {
    var d = parseDateFR(s.date, s.isoDate);
    if (d.getFullYear() === selectedYear && d.getMonth() === selectedMonth) {
      var key = s.date;
      if (!dailyMap[key]) dailyMap[key] = { date: key, dayNum: d.getDate(), count: 0, paid: 0, debt: 0, gross: 0, loss: 0 };
      dailyMap[key].count += 1;
      if (s.isPaid) dailyMap[key].paid += s.total;
      else dailyMap[key].debt += s.total;
      dailyMap[key].gross += s.total;
    }
  });
  acc.losses.forEach(function(l) {
    var d = parseDateFR(l.date, l.isoDate);
    if (d.getFullYear() === selectedYear && d.getMonth() === selectedMonth) {
      var key = l.date;
      if (!dailyMap[key]) dailyMap[key] = { date: key, dayNum: d.getDate(), count: 0, paid: 0, debt: 0, gross: 0, loss: 0 };
      dailyMap[key].loss += l.value;
    }
  });

  var dailyList = Object.values(dailyMap).sort(function(a, b) { return b.dayNum - a.dayNum; });
  var dailyTbody = document.getElementById("bilan-daily-tbody");
  if (dailyList.length === 0) {
    dailyTbody.innerHTML = '<tr><td colspan="7" class="empty-msg">Aucune vente enregistrée pour ' + periodLabel + '.</td></tr>';
  } else {
    dailyTbody.innerHTML = dailyList.map(function(d) {
      var net = d.gross - d.loss;
      var netColor = net < 0 ? "#dc2626" : "#064e3b";
      return '<tr><td><strong>' + d.date + '</strong></td><td>' + d.count + '</td><td>' + formatFCFA(d.paid) + '</td><td>' + formatFCFA(d.debt) + '</td><td>' + formatFCFA(d.gross) + '</td><td style="color:#dc2626;">-' + formatFCFA(d.loss) + '</td><td style="font-weight:700; color:' + netColor + ';">' + formatFCFA(net) + '</td></tr>';
    }).join("");
  }

  var weeks = [
    { label: "Semaine 1", range: "Jours 1 à 7", count: 0, gross: 0, loss: 0 },
    { label: "Semaine 2", range: "Jours 8 à 14", count: 0, gross: 0, loss: 0 },
    { label: "Semaine 3", range: "Jours 15 à 21", count: 0, gross: 0, loss: 0 },
    { label: "Semaine 4", range: "Jours 22 à 28", count: 0, gross: 0, loss: 0 },
    { label: "Semaine 5", range: "Jours 29 à 31", count: 0, gross: 0, loss: 0 }
  ];

  acc.sales.forEach(function(s) {
    var d = parseDateFR(s.date, s.isoDate);
    if (d.getFullYear() === selectedYear && d.getMonth() === selectedMonth) {
      var wIdx = Math.min(4, Math.floor((d.getDate() - 1) / 7));
      weeks[wIdx].count += 1;
      weeks[wIdx].gross += s.total;
    }
  });
  acc.losses.forEach(function(l) {
    var d = parseDateFR(l.date, l.isoDate);
    if (d.getFullYear() === selectedYear && d.getMonth() === selectedMonth) {
      var wIdx = Math.min(4, Math.floor((d.getDate() - 1) / 7));
      weeks[wIdx].loss += l.value;
    }
  });

  document.getElementById("bilan-weekly-tbody").innerHTML = weeks.map(function(w) {
    var net = w.gross - w.loss;
    var netColor = net < 0 ? "#dc2626" : "#064e3b";
    return '<tr><td><strong>' + w.label + '</strong></td><td>' + w.range + '</td><td>' + w.count + '</td><td>' + formatFCFA(w.gross) + '</td><td style="color:#dc2626;">-' + formatFCFA(w.loss) + '</td><td style="font-weight:700; color:' + netColor + ';">' + formatFCFA(net) + '</td></tr>';
  }).join("");

  var monthsData = MONTH_NAMES.map(function(name) { return { name: name, count: 0, gross: 0, loss: 0 }; });
  acc.sales.forEach(function(s) {
    var d = parseDateFR(s.date, s.isoDate);
    if (d.getFullYear() === selectedYear) {
      var mIdx = d.getMonth();
      monthsData[mIdx].count += 1;
      monthsData[mIdx].gross += s.total;
    }
  });
  acc.losses.forEach(function(l) {
    var d = parseDateFR(l.date, l.isoDate);
    if (d.getFullYear() === selectedYear) {
      var mIdx = d.getMonth();
      monthsData[mIdx].loss += l.value;
    }
  });

  document.getElementById("bilan-monthly-tbody").innerHTML = monthsData.map(function(m, idx) {
    var net = m.gross - m.loss;
    var netColor = net < 0 ? "#dc2626" : "#064e3b";
    var rowStyle = idx === selectedMonth ? ' style="background:#ecfdf5; font-weight:600;"' : '';
    return '<tr' + rowStyle + '><td><strong>' + m.name + ' ' + selectedYear + '</strong></td><td>' + m.count + '</td><td>' + formatFCFA(m.gross) + '</td><td style="color:#dc2626;">-' + formatFCFA(m.loss) + '</td><td style="font-weight:700; color:' + netColor + ';">' + formatFCFA(net) + '</td></tr>';
  }).join("");
}

function toggleAccountStatus(email) {
  var acc = db.accounts[email];
  acc.status = acc.status === "actif" ? "bloque" : "actif";
  saveDB();
  renderSuperAdmin();
}

function exportBackupJSON() {
  var blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url;
  a.download = "metaa_sauvegarde_" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
  URL.revokeObjectURL(url);
}

function refreshAllUI() {
  var acc = getActiveAccount();
  var isOwner = currentSession.role === "proprietaire" || currentSession.isSuperAdmin;

  var lowStockProducts = acc.stock.filter(function(p) {
    return p.qty <= (typeof p.minStock !== "undefined" ? p.minStock : 5);
  });
  var stockAlertBanner = document.getElementById("stock-low-alert");
  var caisseAlertBanner = document.getElementById("caisse-low-stock-alert");
  var navStockBtn = document.getElementById("nav-stock-btn");

  if (lowStockProducts.length > 0) {
    var alertItemsText = lowStockProducts.map(function(p) {
      var minVal = typeof p.minStock !== "undefined" ? p.minStock : 5;
      return p.qty === 0
        ? "<strong>" + p.name + "</strong> (RUPTURE : 0 restant)"
        : "<strong>" + p.name + "</strong> (" + p.qty + " restant / seuil min. " + minVal + ")";
    }).join(" • ");

    var bannerHTML = "<strong>Alerte Réapprovisionnement (" + lowStockProducts.length + " produit(s) critique(s)) :</strong> " + alertItemsText;
    stockAlertBanner.innerHTML = bannerHTML;
    stockAlertBanner.classList.remove("hidden");
    caisseAlertBanner.innerHTML = bannerHTML;
    caisseAlertBanner.classList.remove("hidden");
    navStockBtn.textContent = "Stock (" + lowStockProducts.length + " alerte)";
  } else {
    stockAlertBanner.classList.add("hidden");
    caisseAlertBanner.classList.add("hidden");
    navStockBtn.textContent = "Stock";
  }

  var optionsHTML = acc.stock.length === 0
    ? '<option value="">-- Aucun produit en stock --</option>'
    : '<option value="">-- Choisir un produit --</option>' + acc.stock.map(function(p, i) {
        var minVal = typeof p.minStock !== "undefined" ? p.minStock : 5;
        var warnTag = p.qty === 0 ? " [RUPTURE]" : (p.qty <= minVal ? " [STOCK BAS]" : "");
        return '<option value="' + i + '">' + p.name + ' (' + p.qty + ' disp. - ' + formatFCFA(p.price) + ')' + warnTag + '</option>';
      }).join("");
  document.getElementById("pos-product").innerHTML = optionsHTML;
  document.getElementById("loss-product").innerHTML = optionsHTML;

  var totalUnits = 0, totalVal = 0;
  var stockTbody = document.getElementById("stock-tbody");
  if (acc.stock.length === 0) {
    stockTbody.innerHTML = '<tr><td colspan="7" class="empty-msg">Aucun produit enregistré en stock.</td></tr>';
  } else {
    stockTbody.innerHTML = acc.stock.map(function(p, i) {
      var lineVal = p.price * p.qty;
      var minThreshold = typeof p.minStock !== "undefined" ? p.minStock : 5;
      totalUnits += p.qty;
      totalVal += lineVal;

      var statusBadge = '<span class="badge-actif">En stock</span>';
      var rowClass = '';
      if (p.qty === 0) {
        statusBadge = '<span class="badge-bloque">Rupture</span>';
        rowClass = ' class="row-out-stock"';
      } else if (p.qty <= minThreshold) {
        statusBadge = '<span class="badge-faible">Stock faible</span>';
        rowClass = ' class="row-low-stock"';
      }

      var actions = isOwner
        ? '<button type="button" class="btn-gold btn-sm" onclick="openEditProduct(' + i + ')">Modifier</button> <button type="button" class="btn-danger btn-sm" onclick="deleteProduct(' + i + ')">Supprimer</button>'
        : '<span style="color:#6b7280; font-size:0.82rem;">Réservé Propriétaire</span>';

      return '<tr' + rowClass + '><td><strong>' + p.name + '</strong></td><td>' + formatFCFA(p.price) + '</td><td><strong>' + p.qty + '</strong></td><td>' + minThreshold + '</td><td>' + statusBadge + '</td><td>' + formatFCFA(lineVal) + '</td><td class="no-print">' + actions + '</td></tr>';
    }).join("");
  }
  document.getElementById("stock-kpi-value").textContent = formatFCFA(totalVal);
  document.getElementById("stock-kpi-units").textContent = totalUnits + " articles";
  document.getElementById("stock-kpi-refs").textContent = acc.stock.length + " produits";
  document.getElementById("stock-kpi-alerts").textContent = lowStockProducts.length + " alerte(s)";
  document.getElementById("stock-total-qty").textContent = totalUnits;
  document.getElementById("stock-total-val").textContent = formatFCFA(totalVal);

  var totalLossesAmount = 0;
  var lossesTbody = document.getElementById("losses-tbody");
  if (acc.losses.length === 0) {
    lossesTbody.innerHTML = '<tr><td colspan="7" class="empty-msg">Aucune perte déclarée.</td></tr>';
  } else {
    lossesTbody.innerHTML = acc.losses.map(function(l, i) {
      totalLossesAmount += l.value;
      var cancelBtn = isOwner ? '<button type="button" class="btn-secondary btn-sm" onclick="cancelProductLoss(' + i + ')">Annuler</button>' : '-';
      return '<tr><td>' + l.date + '</td><td><strong>' + l.productName + '</strong></td><td style="color:#dc2626; font-weight:700;">-' + l.qty + '</td><td style="color:#dc2626;">' + formatFCFA(l.value) + '</td><td>' + l.reason + '</td><td>' + l.profile + '</td><td class="no-print">' + cancelBtn + '</td></tr>';
    }).join("");
  }
  document.getElementById("total-losses-val").textContent = "Total Pertes : " + formatFCFA(totalLossesAmount);

  var invTbody = document.getElementById("inventory-tbody");
  if (acc.stock.length === 0) {
    invTbody.innerHTML = '<tr><td colspan="4" class="empty-msg">Ajoutez des produits au stock pour réaliser un inventaire.</td></tr>';
  } else {
    invTbody.innerHTML = acc.stock.map(function(p, i) {
      return '<tr><td>' + p.name + '</td><td>' + p.qty + '</td><td><input type="number" min="0" value="' + p.qty + '" onchange="updateInvDiff(' + i + ', ' + p.qty + ', this.value)" style="max-width:110px;"></td><td id="inv-diff-' + i + '">0</td></tr>';
    }).join("");
  }

  var salesTbody = document.getElementById("sales-tbody");
  if (acc.sales.length === 0) {
    salesTbody.innerHTML = '<tr><td colspan="7" class="empty-msg">Aucune vente enregistrée.</td></tr>';
  } else {
    salesTbody.innerHTML = acc.sales.map(function(s) {
      return '<tr><td>' + s.date + '</td><td><strong>' + s.ref + '</strong></td><td>' + s.client + '</td><td>' + s.details + '</td><td>' + s.statusText + '</td><td>' + formatFCFA(s.total) + '</td><td>' + s.profile + '</td></tr>';
    }).join("");
  }

  var totalDebts = 0;
  var debtsTbody = document.getElementById("debts-tbody");
  if (acc.debts.length === 0) {
    debtsTbody.innerHTML = '<tr><td colspan="7" class="empty-msg">Aucune dette client en cours.</td></tr>';
  } else {
    debtsTbody.innerHTML = acc.debts.map(function(d, i) {
      totalDebts += d.remaining;
      return '<tr><td>' + d.date + '</td><td>' + d.ref + '</td><td><strong>' + d.client + '</strong></td><td>' + d.details + '</td><td>' + formatFCFA(d.initial) + '</td><td style="color:#dc2626; font-weight:700;">' + formatFCFA(d.remaining) + '</td><td class="no-print"><button type="button" class="btn-primary btn-sm" onclick="settleDebt(' + i + ')">Encaisser</button></td></tr>';
    }).join("");
  }
  document.getElementById("debts-total-kpi").textContent = formatFCFA(totalDebts);

  var totalCA = acc.sales.reduce(function(sum, s) { return sum + s.total; }, 0);
  var totalEncaisse = totalCA - totalDebts;
  var netCA = totalCA - totalLossesAmount;
  var netEncaisse = totalEncaisse - totalLossesAmount;

  document.getElementById("bilan-ca").textContent = formatFCFA(totalCA);
  document.getElementById("bilan-encaisse").textContent = formatFCFA(totalEncaisse);
  document.getElementById("bilan-dettes").textContent = formatFCFA(totalDebts);
  document.getElementById("bilan-pertes").textContent = "-" + formatFCFA(totalLossesAmount);

  var netCaEl = document.getElementById("bilan-ca-net");
  netCaEl.textContent = formatFCFA(netCA);
  netCaEl.style.color = netCA < 0 ? "#dc2626" : "#064e3b";

  var netEncEl = document.getElementById("bilan-encaisse-net");
  netEncEl.textContent = formatFCFA(netEncaisse);
  netEncEl.style.color = netEncaisse < 0 ? "#dc2626" : "#064e3b";

  renderBilanPeriodTables(acc);
  if (currentSession.isSuperAdmin) renderSuperAdmin();
}

function renderSuperAdmin() {
  var tbody = document.getElementById("superadmin-tbody");
  var keys = Object.keys(db.accounts);
  tbody.innerHTML = keys.map(function(email) {
    var a = db.accounts[email];
    var badge = a.status === "actif" ? '<span class="badge-actif">Actif</span>' : '<span class="badge-bloque">Bloqué</span>';
    var btnLabel = a.status === "actif" ? "Bloquer" : "Activer";
    return '<tr><td><strong>' + a.shop + '</strong></td><td>' + a.email + '</td><td>' + a.pins.caissiere + '</td><td>' + a.pins.superviseur + '</td><td>' + a.pins.proprietaire + '</td><td>' + badge + '</td><td><button type="button" class="btn-secondary btn-sm" onclick="toggleAccountStatus(\'' + a.email + '\')">' + btnLabel + '</button></td></tr>';
  }).join("");
}

document.getElementById("network-status").textContent = "META'A Prêt";

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").then(function(reg) { reg.update(); }).catch(function() {});
}
