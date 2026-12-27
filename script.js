// Fichier script.js — META'A
let state = JSON.parse(localStorage.getItem('metaa_data')) || {
  accounts: [
    {
      name: "Établissement Démo META'A",
      email: "metaa.gestion@gmail.com",
      pins: { caissiere: "1111", superviseur: "2222", proprietaire: "2410" },
      active: true,
      products: [],
      sales: [],
      losses: []
    }
  ],
  currentAccountEmail: null,
  currentRole: null
};

let currentInvoice = [];

function saveState() {
  localStorage.setItem('metaa_data', JSON.stringify(state));
}

function getCurrentAccount() {
  const acc = state.accounts.find(a => a.email === state.currentAccountEmail);
  if (acc && !Array.isArray(acc.losses)) {
    acc.losses = [];
  }
  return acc;
}

function switchAuthTab(tab) {
  document.getElementById('login-form').classList.toggle('hidden', tab !== 'login');
  document.getElementById('register-form').classList.toggle('hidden', tab !== 'register');
  document.querySelectorAll('.tab-btn').forEach((btn, idx) => {
    btn.classList.toggle('active', (tab === 'login' && idx === 0) || (tab === 'register' && idx === 1));
  });
}

function handleRegister(e) {
  e.preventDefault();
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim().toLowerCase();
  if (state.accounts.some(a => a.email === email)) {
    alert("Ce compte email existe déjà.");
    return;
  }
  state.accounts.push({
    name,
    email,
    pins: {
      caissiere: document.getElementById('reg-pin-caissiere').value.trim(),
      superviseur: document.getElementById('reg-pin-superviseur').value.trim(),
      proprietaire: document.getElementById('reg-pin-proprietaire').value.trim()
    },
    active: true,
    products: [],
    sales: [],
    losses: []
  });
  saveState();
  alert("Compte créé avec succès ! Vous pouvez vous connecter.");
  switchAuthTab('login');
}

function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const role = document.getElementById('login-role').value;
  const pin = document.getElementById('login-pin').value.trim();

  if (role === 'superadmin') {
    if (email === 'megnexavier' && pin === '2410') {
      state.currentAccountEmail = state.accounts[0].email;
      state.currentRole = 'superadmin';
      openApp();
    } else {
      alert("Identifiants Super-Admin invalides.");
    }
    return;
  }

  const acc = state.accounts.find(a => a.email === email);
  if (!acc || !acc.active) {
    alert("Compte introuvable ou désactivé.");
    return;
  }
  if (acc.pins[role] !== pin) {
    alert("Code PIN incorrect pour ce profil.");
    return;
  }

  state.currentAccountEmail = acc.email;
  state.currentRole = role;
  openApp();
}

function openApp() {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app-screen').classList.remove('hidden');
  const acc = getCurrentAccount();
  document.getElementById('current-shop-label').textContent = `${acc.name} — Profil : ${state.currentRole.toUpperCase()}`;
  cancelEditProduct();
  refreshAll();
}

function quickSwitchRole(targetRole) {
  const acc = getCurrentAccount();
  const pin = prompt(`Entrez le code PIN pour basculer vers ${targetRole} :`);
  if (pin && acc.pins[targetRole] === pin.trim()) {
    state.currentRole = targetRole;
    openApp();
  } else if (pin !== null) {
    alert("Code PIN incorrect.");
  }
}

function logout() {
  state.currentRole = null;
  document.getElementById('app-screen').classList.add('hidden');
  document.getElementById('auth-screen').classList.remove('hidden');
}

function showSection(sectionId) {
  document.querySelectorAll('.app-section').forEach(s => s.classList.add('hidden'));
  document.getElementById(sectionId).classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.section === sectionId);
  });
}

// ==========================================
// GESTION DU STOCK (AJOUT, MODIFICATION, SUPPRESSION)
// ==========================================
function addProduct() {
  const acc = getCurrentAccount();
  const name = document.getElementById('prod-name').value.trim();
  const price = Number(document.getElementById('prod-price').value);
  const qty = Number(document.getElementById('prod-qty').value);
  if (!name || price <= 0 || qty < 0) return alert("Veuillez remplir correctement les champs.");

  acc.products.push({ id: Date.now(), name, price, qty });
  document.getElementById('prod-name').value = '';
  document.getElementById('prod-price').value = '';
  document.getElementById('prod-qty').value = '';
  saveState();
  refreshAll();
}

function editProduct(id) {
  if (state.currentRole !== 'proprietaire' && state.currentRole !== 'superadmin') {
    return alert("Seul le Propriétaire peut modifier un produit en stock.");
  }
  const acc = getCurrentAccount();
  const prod = acc.products.find(p => p.id === id);
  if (!prod) return;

  const panel = document.getElementById('edit-stock-panel');
  if (panel) {
    document.getElementById('edit-prod-id').value = prod.id;
    document.getElementById('edit-prod-name').value = prod.name;
    document.getElementById('edit-prod-price').value = prod.price;
    document.getElementById('edit-prod-qty').value = prod.qty;
    panel.classList.remove('hidden');
    panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function saveEditedProduct() {
  if (state.currentRole !== 'proprietaire' && state.currentRole !== 'superadmin') {
    return alert("Action réservée au Propriétaire.");
  }
  const acc = getCurrentAccount();
  const id = Number(document.getElementById('edit-prod-id').value);
  const name = document.getElementById('edit-prod-name').value.trim();
  const price = Number(document.getElementById('edit-prod-price').value);
  const qty = Number(document.getElementById('edit-prod-qty').value);

  if (!name || price <= 0 || qty < 0) {
    return alert("Veuillez saisir un nom, un prix et une quantité valides.");
  }

  const prod = acc.products.find(p => p.id === id);
  if (prod) {
    prod.name = name;
    prod.price = price;
    prod.qty = qty;
  }

  cancelEditProduct();
  saveState();
  refreshAll();
  alert("Produit mis à jour avec succès !");
}

function cancelEditProduct() {
  const panel = document.getElementById('edit-stock-panel');
  if (panel) {
    panel.classList.add('hidden');
    document.getElementById('edit-prod-id').value = '';
    document.getElementById('edit-prod-name').value = '';
    document.getElementById('edit-prod-price').value = '';
    document.getElementById('edit-prod-qty').value = '';
  }
}

function deleteProduct(id) {
  if (state.currentRole !== 'proprietaire' && state.currentRole !== 'superadmin') {
    return alert("Seul le Propriétaire peut supprimer un produit du stock.");
  }
  if (!confirm("Voulez-vous vraiment supprimer ce produit du stock ?")) return;

  const acc = getCurrentAccount();
  acc.products = acc.products.filter(p => p.id !== id);
  cancelEditProduct();
  saveState();
  refreshAll();
}

// ==========================================
// GESTION DES PERTES (INVENTAIRE -> DÉDUIT DU STOCK & VENTES)
// ==========================================
function addStockLoss() {
  const acc = getCurrentAccount();
  const select = document.getElementById('loss-product-select');
  const prodId = Number(select.value);
  const qty = Number(document.getElementById('loss-qty').value);
  const reason = document.getElementById('loss-reason').value.trim() || "Non précisé";

  if (!prodId || qty <= 0) {
    return alert("Veuillez choisir un produit et saisir une quantité valide.");
  }

  const prod = acc.products.find(p => p.id === prodId);
  if (!prod) return alert("Produit introuvable.");
  if (qty > prod.qty) {
    return alert(`Stock insuffisant (${prod.qty} unités disponibles).`);
  }

  // Déduction automatique du stock
  prod.qty -= qty;

  // Enregistrement de la perte
  acc.losses.unshift({
    id: Date.now(),
    date: new Date().toLocaleDateString('fr-FR'),
    productId: prod.id,
    name: prod.name,
    unitPrice: prod.price,
    qty: qty,
    total: prod.price * qty,
    reason: reason
  });

  document.getElementById('loss-qty').value = 1;
  document.getElementById('loss-reason').value = '';
  saveState();
  refreshAll();
  alert("Perte enregistrée, déduite du stock et soustraite du total des ventes.");
}

function deleteStockLoss(lossId) {
  if (!confirm("Annuler cette perte et remettre la quantité en stock ?")) return;
  const acc = getCurrentAccount();
  const idx = acc.losses.findIndex(l => l.id === lossId);
  if (idx === -1) return;

  const loss = acc.losses[idx];
  const prod = acc.products.find(p => p.id === loss.productId || p.name === loss.name);
  if (prod) {
    prod.qty += loss.qty;
  }

  acc.losses.splice(idx, 1);
  saveState();
  refreshAll();
}

// ==========================================
// CAISSE & FACTURES
// ==========================================
function addToInvoice() {
  const acc = getCurrentAccount();
  const prodId = Number(document.getElementById('invoice-product-select').value);
  const qty = Number(document.getElementById('invoice-qty').value);
  const prod = acc.products.find(p => p.id === prodId);
  if (!prod || qty <= 0) return alert("Sélectionnez un produit valide.");
  if (qty > prod.qty) return alert("Stock insuffisant.");

  currentInvoice.push({ id: prod.id, name: prod.name, price: prod.price, qty });
  renderInvoice();
}

function renderInvoice() {
  const tbody = document.getElementById('invoice-items-body');
  if (currentInvoice.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5">Aucun produit ajouté à la facture en cours.</td></tr>';
    document.getElementById('invoice-total').textContent = '0 FCFA';
    return;
  }
  let total = 0;
  tbody.innerHTML = currentInvoice.map((item, idx) => {
    const sub = item.price * item.qty;
    total += sub;
    return `<tr>
      <td>${item.name}</td>
      <td>${item.price.toLocaleString('fr-FR')} FCFA</td>
      <td>${item.qty}</td>
      <td>${sub.toLocaleString('fr-FR')} FCFA</td>
      <td><button type="button" class="btn-danger" onclick="currentInvoice.splice(${idx},1);renderInvoice()">Retirer</button></td>
    </tr>`;
  }).join('');
  document.getElementById('invoice-total').textContent = `${total.toLocaleString('fr-FR')} FCFA`;
}

function clearInvoice() {
  currentInvoice = [];
  renderInvoice();
}

function validateInvoice() {
  if (currentInvoice.length === 0) return alert("La facture est vide.");
  const status = document.getElementById('invoice-status').value;
  const mode = document.getElementById('invoice-payment-mode').value;
  const client = document.getElementById('invoice-client').value.trim() || "Client comptoir";
  if (status === 'En Dette' && !document.getElementById('invoice-client').value.trim()) {
    return alert("Le nom du client est obligatoire pour une facture en dette.");
  }

  const acc = getCurrentAccount();
  let total = 0;
  currentInvoice.forEach(item => {
    total += item.price * item.qty;
    const p = acc.products.find(x => x.id === item.id);
    if (p) p.qty -= item.qty;
  });

  acc.sales.unshift({
    date: new Date().toLocaleDateString('fr-FR'),
    ref: 'FAC-' + Math.floor(1000 + Math.random() * 9000),
    client,
    items: currentInvoice.map(i => `${i.name} (x${i.qty})`).join(', '),
    status,
    mode,
    total,
    remaining: status === 'En Dette' ? total : 0,
    role: state.currentRole
  });

  clearInvoice();
  saveState();
  refreshAll();
  alert("Facture enregistrée !");
}

function payDebt(idx) {
  const acc = getCurrentAccount();
  const sale = acc.sales[idx];
  sale.remaining = 0;
  sale.status = 'Payée (Dette soldée)';
  saveState();
  refreshAll();
}

// ==========================================
// ACTUALISATION GLOBALE DE L'INTERFACE
// ==========================================
function refreshAll() {
  const acc = getCurrentAccount();
  const isOwner = state.currentRole === 'proprietaire' || state.currentRole === 'superadmin';

  // 1. Listes déroulantes Caisse & Pertes
  const select = document.getElementById('invoice-product-select');
  select.innerHTML = acc.products.map(p => `<option value="${p.id}" data-price="${p.price}">${p.name} (Stock: ${p.qty} - ${p.price} FCFA)</option>`).join('');
  select.onchange = () => {
    const opt = select.options[select.selectedIndex];
    document.getElementById('invoice-unit-price').value = opt ? opt.dataset.price : '';
  };
  if (select.options.length > 0) {
    select.onchange();
  } else {
    document.getElementById('invoice-unit-price').value = '';
  }

  const lossSelect = document.getElementById('loss-product-select');
  if (lossSelect) {
    lossSelect.innerHTML = '<option value="">-- Choisir un produit en stock --</option>' +
      acc.products.map(p => `<option value="${p.id}">${p.name} (Dispo: ${p.qty} - ${p.price} FCFA)</option>`).join('');
  }

  // 2. Tableau du Stock
  let totalVal = 0, totalUnits = 0;
  document.getElementById('stock-table-body').innerHTML = acc.products.map(p => {
    const val = p.price * p.qty;
    totalVal += val;
    totalUnits += p.qty;
    const actionsHtml = isOwner
      ? `<button type="button" class="btn-secondary" onclick="editProduct(${p.id})">Modifier</button>
         <button type="button" class="btn-danger" onclick="deleteProduct(${p.id})">Supprimer</button>`
      : `<small style="color:#888;">Propriétaire uniquement</small>`;

    return `<tr>
      <td>${p.name}</td>
      <td>${p.price.toLocaleString('fr-FR')} FCFA</td>
      <td>${p.qty}</td>
      <td>${val.toLocaleString('fr-FR')} FCFA</td>
      <td>${actionsHtml}</td>
    </tr>`;
  }).join('');

  document.getElementById('kpi-stock-value').textContent = `${totalVal.toLocaleString('fr-FR')} FCFA`;
  document.getElementById('kpi-stock-units').textContent = `${totalUnits} articles`;
  document.getElementById('kpi-stock-refs').textContent = `${acc.products.length} produits`;

  const footerUnits = document.getElementById('stock-footer-units');
  const footerVal = document.getElementById('stock-footer-value');
  if (footerUnits) footerUnits.textContent = totalUnits;
  if (footerVal) footerVal.textContent = `${totalVal.toLocaleString('fr-FR')} FCFA`;

  // 3. Tableau Inventaire Physique
  document.getElementById('inventory-table-body').innerHTML = acc.products.map(p => `
    <tr>
      <td>${p.name}</td>
      <td>${p.qty}</td>
      <td><input type="number" value="${p.qty}" onchange="this.parentElement.nextElementSibling.textContent = this.value - ${p.qty}"></td>
      <td>0</td>
    </tr>
  `).join('');

  // 4. Tableau Pertes & Calcul du Total Pertes
  let totalLosses = 0;
  const lossesBody = document.getElementById('losses-table-body');
  if (lossesBody) {
    if (acc.losses.length === 0) {
      lossesBody.innerHTML = '<tr><td colspan="7">Aucune perte enregistrée.</td></tr>';
    } else {
      lossesBody.innerHTML = acc.losses.map(l => {
        totalLosses += l.total;
        return `<tr>
          <td>${l.date}</td>
          <td>${l.name}</td>
          <td>${l.unitPrice.toLocaleString('fr-FR')} FCFA</td>
          <td>${l.qty}</td>
          <td style="color:#dc3545; font-weight:bold;">- ${l.total.toLocaleString('fr-FR')} FCFA</td>
          <td>${l.reason}</td>
          <td><button type="button" class="btn-secondary" onclick="deleteStockLoss(${l.id})">Annuler</button></td>
        </tr>`;
      }).join('');
    }
  }
  const kpiLossesTotal = document.getElementById('kpi-losses-total');
  if (kpiLossesTotal) kpiLossesTotal.textContent = `- ${totalLosses.toLocaleString('fr-FR')} FCFA`;

  // 5. Tableau des Ventes & Déduction des Pertes
  let grossCa = 0, debtsTotal = 0;
  document.getElementById('sales-table-body').innerHTML = acc.sales.map(s => {
    grossCa += s.total;
    debtsTotal += s.remaining;
    return `<tr>
      <td>${s.date}</td><td>${s.ref}</td><td>${s.client}</td><td>${s.items}</td>
      <td>${s.status} (${s.mode})</td><td>${s.total.toLocaleString('fr-FR')} FCFA</td><td>${s.role}</td>
    </tr>`;
  }).join('');

  const netCa = Math.max(0, grossCa - totalLosses);
  const netPaid = Math.max(0, (grossCa - debtsTotal) - totalLosses);

  const salesGrossEl = document.getElementById('sales-gross-total');
  const salesDeductedEl = document.getElementById('sales-losses-deducted');
  const salesNetEl = document.getElementById('sales-net-total');
  if (salesGrossEl) salesGrossEl.textContent = `${grossCa.toLocaleString('fr-FR')} FCFA`;
  if (salesDeductedEl) salesDeductedEl.textContent = `- ${totalLosses.toLocaleString('fr-FR')} FCFA`;
  if (salesNetEl) salesNetEl.textContent = `${netCa.toLocaleString('fr-FR')} FCFA`;

  // 6. Tableau des Dettes
  document.getElementById('debts-table-body').innerHTML = acc.sales.map((s, idx) => s.remaining > 0 ? `
    <tr>
      <td>${s.date}</td><td>${s.ref}</td><td>${s.client}</td><td>${s.items}</td>
      <td>${s.total.toLocaleString('fr-FR')} FCFA</td><td>${s.remaining.toLocaleString('fr-FR')} FCFA</td>
      <td><button type="button" class="btn-primary" onclick="payDebt(${idx})">Solder</button></td>
    </tr>` : '').join('');

  document.getElementById('kpi-debts-total').textContent = `${debtsTotal.toLocaleString('fr-FR')} FCFA`;

  // 7. Bilan Financier (avec pertes déduites)
  document.getElementById('bilan-ca').textContent = `${netCa.toLocaleString('fr-FR')} FCFA`;
  document.getElementById('bilan-paid').textContent = `${netPaid.toLocaleString('fr-FR')} FCFA`;
  document.getElementById('bilan-debts').textContent = `${debtsTotal.toLocaleString('fr-FR')} FCFA`;

  // 8. Super-Admin
  document.getElementById('admin-accounts-body').innerHTML = state.accounts.map(a => `
    <tr>
      <td>${a.name}</td><td>${a.email}</td>
      <td>${a.pins.caissiere}</td><td>${a.pins.superviseur}</td><td>${a.pins.proprietaire}</td>
      <td>${a.active ? 'Actif' : 'Suspendu'}</td><td>—</td>
    </tr>
  `).join('');
}

function exportJSON() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'sauvegarde-metaa.json';
  a.click();
}
