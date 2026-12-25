// Fichier script.js — META'A
let state = JSON.parse(localStorage.getItem('metaa_data')) || {
  accounts: [
    {
      name: "Établissement Démo META'A",
      email: "metaa.gestion@gmail.com",
      pins: { caissiere: "1111", superviseur: "2222", proprietaire: "2410" },
      active: true,
      products: [],
      sales: []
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
  return state.accounts.find(a => a.email === state.currentAccountEmail);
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
    sales: []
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

function deleteProduct(id) {
  const acc = getCurrentAccount();
  acc.products = acc.products.filter(p => p.id !== id);
  saveState();
  refreshAll();
}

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
      <td>${item.price} FCFA</td>
      <td>${item.qty}</td>
      <td>${sub} FCFA</td>
      <td><button type="button" class="btn-danger" onclick="currentInvoice.splice(${idx},1);renderInvoice()">Retirer</button></td>
    </tr>`;
  }).join('');
  document.getElementById('invoice-total').textContent = `${total} FCFA`;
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

function refreshAll() {
  const acc = getCurrentAccount();
  const select = document.getElementById('invoice-product-select');
  select.innerHTML = acc.products.map(p => `<option value="${p.id}" data-price="${p.price}">${p.name} (Stock: ${p.qty})</option>`).join('');
  select.onchange = () => {
    const opt = select.options[select.selectedIndex];
    document.getElementById('invoice-unit-price').value = opt ? opt.dataset.price : '';
  };
  if (select.options.length > 0) select.onchange();

  let totalVal = 0, totalUnits = 0;
  document.getElementById('stock-table-body').innerHTML = acc.products.map(p => {
    const val = p.price * p.qty;
    totalVal += val;
    totalUnits += p.qty;
    return `<tr>
      <td>${p.name}</td>
      <td>${p.price} FCFA</td>
      <td>${p.qty}</td>
      <td>${val} FCFA</td>
      <td><button type="button" class="btn-danger" onclick="deleteProduct(${p.id})">Supprimer</button></td>
    </tr>`;
  }).join('');

  document.getElementById('kpi-stock-value').textContent = `${totalVal} FCFA`;
  document.getElementById('kpi-stock-units').textContent = `${totalUnits} articles`;
  document.getElementById('kpi-stock-refs').textContent = `${acc.products.length} produits`;

  document.getElementById('inventory-table-body').innerHTML = acc.products.map(p => `
    <tr>
      <td>${p.name}</td>
      <td>${p.qty}</td>
      <td><input type="number" value="${p.qty}" onchange="this.parentElement.nextElementSibling.textContent = this.value - ${p.qty}"></td>
      <td>0</td>
    </tr>
  `).join('');

  let ca = 0, debtsTotal = 0;
  document.getElementById('sales-table-body').innerHTML = acc.sales.map(s => {
    ca += s.total;
    debtsTotal += s.remaining;
    return `<tr>
      <td>${s.date}</td><td>${s.ref}</td><td>${s.client}</td><td>${s.items}</td>
      <td>${s.status} (${s.mode})</td><td>${s.total} FCFA</td><td>${s.role}</td>
    </tr>`;
  }).join('');

  document.getElementById('debts-table-body').innerHTML = acc.sales.map((s, idx) => s.remaining > 0 ? `
    <tr>
      <td>${s.date}</td><td>${s.ref}</td><td>${s.client}</td><td>${s.items}</td>
      <td>${s.total} FCFA</td><td>${s.remaining} FCFA</td>
      <td><button type="button" class="btn-primary" onclick="payDebt(${idx})">Solder</button></td>
    </tr>` : '').join('');

  document.getElementById('kpi-debts-total').textContent = `${debtsTotal} FCFA`;
  document.getElementById('bilan-ca').textContent = `${ca} FCFA`;
  document.getElementById('bilan-paid').textContent = `${ca - debtsTotal} FCFA`;
  document.getElementById('bilan-debts').textContent = `${debtsTotal} FCFA`;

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
