import {
  calculateBill,
  formatMoney,
  formatReceiptText,
} from "./splitter.js";

const STORAGE_KEY = "canteen-split-session-v1";

const AVATAR_COLORS = [
  "#c2410c",
  "#0f766e",
  "#1d4ed8",
  "#9333ea",
  "#b45309",
  "#be123c",
  "#15803d",
  "#4338ca",
];

function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function createSampleSession() {
  const p1 = { id: "p_aarav", name: "Aarav" };
  const p2 = { id: "p_priya", name: "Priya" };
  const p3 = { id: "p_kabir", name: "Kabir" };
  const p4 = { id: "p_meera", name: "Meera" };

  return {
    title: "College Canteen Hangout",
    currency: "INR",
    participants: [p1, p2, p3, p4],
    items: [
      {
        id: "i_chai",
        name: "Masala Chai",
        price: 20,
        qty: 4,
        assigneeIds: [p1.id, p2.id, p3.id, p4.id],
      },
      {
        id: "i_fries",
        name: "Peri Peri Fries (Shared)",
        price: 120,
        qty: 1,
        assigneeIds: [p1.id, p2.id, p3.id, p4.id],
      },
      {
        id: "i_roll",
        name: "Paneer Tikka Roll",
        price: 110,
        qty: 1,
        assigneeIds: [p1.id],
      },
      {
        id: "i_maggi",
        name: "Cheese Maggi",
        price: 75,
        qty: 1,
        assigneeIds: [p2.id, p4.id],
      },
      {
        id: "i_coldcoffee",
        name: "Cold Coffee",
        price: 85,
        qty: 1,
        assigneeIds: [p3.id],
      },
    ],
    taxMode: "percent",
    taxValue: 5,
    extraCharges: 20,
  };
}

function createEmptySession() {
  return {
    title: "Canteen Hangout Bill",
    currency: "INR",
    participants: [],
    items: [],
    taxMode: "percent",
    taxValue: 0,
    extraCharges: 0,
  };
}

function loadSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.participants) && Array.isArray(parsed.items)) {
        return parsed;
      }
    }
  } catch {
    // Ignore corrupted storage and fall back to sample
  }
  return createSampleSession();
}

let state = loadSession();
let newItemAssigneeIds = new Set(state.participants.map((p) => p.id));
let showRawReceipt = false;

// DOM references
const sessionTitleInput = document.getElementById("session-title");
const currencySelect = document.getElementById("currency-select");
const sessionStatsPill = document.getElementById("session-stats-pill");

const friendForm = document.getElementById("friend-form");
const friendNameInput = document.getElementById("friend-name-input");
const friendsListEl = document.getElementById("friends-list");

const itemForm = document.getElementById("item-form");
const itemNameInput = document.getElementById("item-name-input");
const itemPriceInput = document.getElementById("item-price-input");
const itemQtyInput = document.getElementById("item-qty-input");
const newItemAssigneesEl = document.getElementById("new-item-assignees");
const itemsListEl = document.getElementById("items-list");
const splitAllItemsBtn = document.getElementById("split-all-items-btn");
const unassignedAlert = document.getElementById("unassigned-alert");
const unassignedAlertText = document.getElementById("unassigned-alert-text");

const taxValueInput = document.getElementById("tax-value-input");
const taxModePercentBtn = document.getElementById("tax-mode-percent");
const taxModeFlatBtn = document.getElementById("tax-mode-flat");
const extraChargesInput = document.getElementById("extra-charges-input");
const evenSplitSummary = document.getElementById("even-split-summary");

const receiptVisualEl = document.getElementById("receipt-visual");
const receiptRawEl = document.getElementById("receipt-raw");
const copyReceiptBtn = document.getElementById("copy-receipt-btn");
const copyBtnLabel = document.getElementById("copy-btn-label");
const downloadTxtBtn = document.getElementById("download-txt-btn");
const printReceiptBtn = document.getElementById("print-receipt-btn");
const toggleRawBtn = document.getElementById("toggle-raw-btn");
const loadSampleBtn = document.getElementById("load-sample-btn");
const resetBtn = document.getElementById("reset-btn");

function saveSession() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota exceeded or unavailable
  }
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getParticipantColor(index) {
  return AVATAR_COLORS[index % AVATAR_COLORS.length];
}

function renderFriends() {
  if (state.participants.length === 0) {
    friendsListEl.innerHTML = `<p class="empty-state">Add friends above to start splitting dishes and shared snacks.</p>`;
    return;
  }

  friendsListEl.innerHTML = state.participants
    .map((p, idx) => {
      const color = getParticipantColor(idx);
      return `
        <span class="friend-chip">
          <span class="friend-dot" style="background:${color}"></span>
          <span>${escapeHtml(p.name)}</span>
          <button
            type="button"
            class="chip-remove"
            data-remove-friend="${escapeHtml(p.id)}"
            aria-label="Remove ${escapeHtml(p.name)}"
            title="Remove ${escapeHtml(p.name)}"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </span>
      `;
    })
    .join("");
}

function renderNewItemAssignees() {
  if (state.participants.length === 0) {
    newItemAssigneesEl.innerHTML = `<span class="hint-text">Add friends first</span>`;
    return;
  }

  const allSelected = state.participants.every((p) => newItemAssigneeIds.has(p.id));
  const pills = [
    `<button type="button" class="assignee-pill pill-all ${allSelected ? "selected" : ""}" data-new-assign-all="1">Everyone</button>`,
    ...state.participants.map((p) => {
      const selected = newItemAssigneeIds.has(p.id);
      return `<button type="button" class="assignee-pill ${selected ? "selected" : ""}" data-new-assign="${escapeHtml(
        p.id
      )}">${escapeHtml(p.name)}</button>`;
    }),
  ];
  newItemAssigneesEl.innerHTML = pills.join("");
}

function renderItems(summary) {
  if (state.items.length === 0) {
    itemsListEl.innerHTML = `<li class="empty-state">No dishes added yet. Add a snack or dish above.</li>`;
    return;
  }

  itemsListEl.innerHTML = summary.items
    .map((item) => {
      const isUnassigned = item.assigneeIds.length === 0;
      const allAssigned =
        state.participants.length > 0 &&
        state.participants.every((p) => item.assigneeIds.includes(p.id));

      const shareNote = isUnassigned
        ? "Pick at least 1 friend"
        : item.assigneeIds.length === 1
        ? "1 person"
        : `${formatMoney(
            Math.round(item.lineTotalCents / item.assigneeIds.length),
            summary.currency
          )} each (${item.assigneeIds.length} way)`;

      const friendButtons =
        state.participants.length === 0
          ? `<span class="hint-text">Add friends to assign this item</span>`
          : `
            <div class="assignee-pill-row">
              <button
                type="button"
                class="assignee-pill pill-all ${allAssigned ? "selected" : ""}"
                data-item-all="${escapeHtml(item.id)}"
              >
                All
              </button>
              ${state.participants
                .map((p) => {
                  const active = item.assigneeIds.includes(p.id);
                  return `
                    <button
                      type="button"
                      class="assignee-pill ${active ? "selected" : ""}"
                      data-item-id="${escapeHtml(item.id)}"
                      data-person-id="${escapeHtml(p.id)}"
                    >
                      ${escapeHtml(p.name)}
                    </button>
                  `;
                })
                .join("")}
            </div>
          `;

      return `
        <li class="item-row ${isUnassigned ? "unassigned" : ""}">
          <div class="item-row-top">
            <div class="item-title-block">
              <span class="item-name">${escapeHtml(item.name)}</span>
              <span class="item-unit-note">(${formatMoney(item.unitCents, summary.currency)} ea)</span>
            </div>
            <div class="item-controls">
              <div class="qty-stepper" aria-label="Quantity for ${escapeHtml(item.name)}">
                <button type="button" class="qty-btn" data-qty-dec="${escapeHtml(item.id)}" aria-label="Decrease quantity">−</button>
                <span class="qty-val">${item.qty}</span>
                <button type="button" class="qty-btn" data-qty-inc="${escapeHtml(item.id)}" aria-label="Increase quantity">+</button>
              </div>
              <span class="item-line-total">${formatMoney(item.lineTotalCents, summary.currency)}</span>
              <button
                type="button"
                class="icon-btn"
                data-remove-item="${escapeHtml(item.id)}"
                aria-label="Remove ${escapeHtml(item.name)}"
                title="Remove dish"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                </svg>
              </button>
            </div>
          </div>
          <div class="item-row-assignees">
            ${friendButtons}
            <span class="share-badge">${escapeHtml(shareNote)}</span>
          </div>
        </li>
      `;
    })
    .join("");
}

function renderReceipt(summary) {
  const cur = summary.currency;
  const nowStr = new Date().toLocaleString([], {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const taxLabel =
    summary.taxMode === "percent" ? `Tax (${summary.taxValue}%)` : "Taxes";

  const itemsHtml =
    summary.items.length === 0
      ? `<div class="rcpt-line"><span class="rcpt-line-label">(No items yet)</span><span class="rcpt-line-val">${formatMoney(0, cur)}</span></div>`
      : summary.items
          .map((item) => {
            const label = item.qty > 1 ? `${item.qty}x ${item.name}` : item.name;
            return `
              <div class="rcpt-line">
                <span class="rcpt-line-label">${escapeHtml(label)}</span>
                <span class="rcpt-line-val">${formatMoney(item.lineTotalCents, cur)}</span>
              </div>
            `;
          })
          .join("");

  const perPersonHtml =
    summary.perPerson.length === 0
      ? `<div class="rcpt-meta">Add friends to calculate per-person shares.</div>`
      : summary.perPerson
          .map((person) => {
            const dishLines = person.items
              .map((it) => {
                const splitTag = it.sharedWithCount > 1 ? ` (1/${it.sharedWithCount})` : "";
                return `
                  <div class="rcpt-person-subline">
                    <span>· ${escapeHtml(it.name)}${splitTag}</span>
                    <span>${formatMoney(it.shareCents, cur)}</span>
                  </div>
                `;
              })
              .join("");

            const evenExtras = person.taxShareCents + person.extraShareCents;
            const extrasLine =
              evenExtras > 0
                ? `
                  <div class="rcpt-person-subline">
                    <span>· Tax &amp; Extras (even)</span>
                    <span>${formatMoney(evenExtras, cur)}</span>
                  </div>
                `
                : "";

            return `
              <div class="rcpt-person-block">
                <div class="rcpt-person-head">
                  <span>${escapeHtml(person.name.toUpperCase())}</span>
                  <span>${formatMoney(person.totalCents, cur)}</span>
                </div>
                ${dishLines}
                ${extrasLine}
              </div>
            `;
          })
          .join("");

  const unassignedLine =
    summary.unassignedItems.length > 0
      ? `
        <hr class="rcpt-divider" />
        <div class="rcpt-line">
          <span class="rcpt-line-label">UNASSIGNED (${summary.unassignedItems.length})</span>
          <span class="rcpt-line-val">${formatMoney(
            summary.unassignedItems.reduce((s, i) => s + i.lineTotalCents, 0),
            cur
          )}</span>
        </div>
      `
      : "";

  receiptVisualEl.innerHTML = `
    <div class="rcpt-header">
      <div class="rcpt-store">${escapeHtml(summary.title)}</div>
      <div class="rcpt-meta">${escapeHtml(nowStr)} · ${summary.participants.length} FRIENDS</div>
    </div>

    <div class="rcpt-section-title">Itemized Bill</div>
    ${itemsHtml}

    <hr class="rcpt-divider" />
    <div class="rcpt-line">
      <span class="rcpt-line-label">Subtotal</span>
      <span class="rcpt-line-val">${formatMoney(summary.subtotalCents, cur)}</span>
    </div>
    <div class="rcpt-line">
      <span class="rcpt-line-label">${escapeHtml(taxLabel)}</span>
      <span class="rcpt-line-val">${formatMoney(summary.taxCents, cur)}</span>
    </div>
    <div class="rcpt-line">
      <span class="rcpt-line-label">Extra Charges</span>
      <span class="rcpt-line-val">${formatMoney(summary.extraChargesCents, cur)}</span>
    </div>

    <hr class="rcpt-divider-double" />
    <div class="rcpt-line rcpt-grand">
      <span class="rcpt-line-label">GRAND TOTAL</span>
      <span class="rcpt-line-val">${formatMoney(summary.grandTotalCents, cur)}</span>
    </div>
    <hr class="rcpt-divider-double" />

    <div class="rcpt-section-title">Split Per Person</div>
    ${perPersonHtml}
    ${unassignedLine}

    <div class="rcpt-footer">
      <div>THANK YOU FOR HANGING OUT!</div>
      <div class="rcpt-barcode" aria-hidden="true"></div>
    </div>
  `;

  receiptRawEl.textContent = formatReceiptText(summary, nowStr);
  receiptVisualEl.classList.toggle("hidden", showRawReceipt);
  receiptRawEl.classList.toggle("hidden", !showRawReceipt);
  toggleRawBtn.textContent = showRawReceipt ? "Styled receipt" : "Raw text";
}

function render() {
  const summary = calculateBill(state);

  // Sync top/form controls without clobbering focused inputs
  if (document.activeElement !== sessionTitleInput) {
    sessionTitleInput.value = state.title;
  }
  currencySelect.value = state.currency;
  if (document.activeElement !== taxValueInput) {
    taxValueInput.value = state.taxValue;
  }
  if (document.activeElement !== extraChargesInput) {
    extraChargesInput.value = state.extraCharges;
  }

  taxModePercentBtn.classList.toggle("active", state.taxMode === "percent");
  taxModeFlatBtn.classList.toggle("active", state.taxMode === "flat");

  sessionStatsPill.textContent = `${state.participants.length} ${
    state.participants.length === 1 ? "friend" : "friends"
  } · ${state.items.length} ${state.items.length === 1 ? "item" : "items"}`;

  if (summary.unassignedItems.length > 0) {
    unassignedAlert.classList.remove("hidden");
    unassignedAlertText.textContent = `${summary.unassignedItems.length} ${
      summary.unassignedItems.length === 1 ? "item has" : "items have"
    } no friend assigned yet — pick who shared it below.`;
  } else {
    unassignedAlert.classList.add("hidden");
  }

  const totalExtras = summary.taxCents + summary.extraChargesCents;
  if (state.participants.length > 0) {
    const approxPerPerson = Math.round(totalExtras / state.participants.length);
    evenSplitSummary.textContent = `Total taxes + extra charges: ${formatMoney(
      totalExtras,
      summary.currency
    )} (${formatMoney(approxPerPerson, summary.currency)} per person across ${
      state.participants.length
    } ${state.participants.length === 1 ? "friend" : "friends"}).`;
  } else {
    evenSplitSummary.textContent = `Total taxes + extra charges: ${formatMoney(
      totalExtras,
      summary.currency
    )}. Add friends to split evenly.`;
  }

  renderFriends();
  renderNewItemAssignees();
  renderItems(summary);
  renderReceipt(summary);
  saveSession();
}

// Event Handlers
sessionTitleInput.addEventListener("input", (e) => {
  state.title = e.target.value;
  render();
});

currencySelect.addEventListener("change", (e) => {
  state.currency = e.target.value;
  render();
});

friendForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const raw = friendNameInput.value.trim();
  if (!raw) return;

  const names = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  for (const name of names) {
    const newPerson = { id: uid("p"), name };
    state.participants.push(newPerson);
    newItemAssigneeIds.add(newPerson.id);
  }

  friendNameInput.value = "";
  render();
});

friendsListEl.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-remove-friend]");
  if (!btn) return;
  const id = btn.getAttribute("data-remove-friend");
  state.participants = state.participants.filter((p) => p.id !== id);
  state.items = state.items.map((item) => ({
    ...item,
    assigneeIds: item.assigneeIds.filter((pid) => pid !== id),
  }));
  newItemAssigneeIds.delete(id);
  render();
});

newItemAssigneesEl.addEventListener("click", (e) => {
  const allBtn = e.target.closest("[data-new-assign-all]");
  if (allBtn) {
    const allSelected = state.participants.every((p) => newItemAssigneeIds.has(p.id));
    if (allSelected) {
      newItemAssigneeIds.clear();
    } else {
      newItemAssigneeIds = new Set(state.participants.map((p) => p.id));
    }
    renderNewItemAssignees();
    return;
  }

  const personBtn = e.target.closest("[data-new-assign]");
  if (!personBtn) return;
  const pid = personBtn.getAttribute("data-new-assign");
  if (newItemAssigneeIds.has(pid)) {
    newItemAssigneeIds.delete(pid);
  } else {
    newItemAssigneeIds.add(pid);
  }
  renderNewItemAssignees();
});

itemForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = itemNameInput.value.trim();
  const price = Number(itemPriceInput.value);
  const qty = Math.max(1, Math.floor(Number(itemQtyInput.value) || 1));

  if (!name || !Number.isFinite(price) || price < 0) return;

  const assigneeIds = state.participants
    .filter((p) => newItemAssigneeIds.has(p.id))
    .map((p) => p.id);

  state.items.push({
    id: uid("i"),
    name,
    price,
    qty,
    assigneeIds,
  });

  itemNameInput.value = "";
  itemPriceInput.value = "";
  itemQtyInput.value = "1";
  itemNameInput.focus();
  render();
});

itemsListEl.addEventListener("click", (e) => {
  const incBtn = e.target.closest("[data-qty-inc]");
  if (incBtn) {
    const id = incBtn.getAttribute("data-qty-inc");
    const item = state.items.find((it) => it.id === id);
    if (item) item.qty += 1;
    render();
    return;
  }

  const decBtn = e.target.closest("[data-qty-dec]");
  if (decBtn) {
    const id = decBtn.getAttribute("data-qty-dec");
    const item = state.items.find((it) => it.id === id);
    if (item && item.qty > 1) item.qty -= 1;
    render();
    return;
  }

  const removeBtn = e.target.closest("[data-remove-item]");
  if (removeBtn) {
    const id = removeBtn.getAttribute("data-remove-item");
    state.items = state.items.filter((it) => it.id !== id);
    render();
    return;
  }

  const allBtn = e.target.closest("[data-item-all]");
  if (allBtn) {
    const id = allBtn.getAttribute("data-item-all");
    const item = state.items.find((it) => it.id === id);
    if (!item) return;
    const allAssigned = state.participants.every((p) => item.assigneeIds.includes(p.id));
    item.assigneeIds = allAssigned ? [] : state.participants.map((p) => p.id);
    render();
    return;
  }

  const pillBtn = e.target.closest("[data-item-id][data-person-id]");
  if (pillBtn) {
    const itemId = pillBtn.getAttribute("data-item-id");
    const personId = pillBtn.getAttribute("data-person-id");
    const item = state.items.find((it) => it.id === itemId);
    if (!item) return;
    if (item.assigneeIds.includes(personId)) {
      item.assigneeIds = item.assigneeIds.filter((pid) => pid !== personId);
    } else {
      item.assigneeIds.push(personId);
    }
    render();
  }
});

splitAllItemsBtn.addEventListener("click", () => {
  const allIds = state.participants.map((p) => p.id);
  state.items = state.items.map((item) => ({
    ...item,
    assigneeIds: [...allIds],
  }));
  render();
});

taxModePercentBtn.addEventListener("click", () => {
  state.taxMode = "percent";
  render();
});

taxModeFlatBtn.addEventListener("click", () => {
  state.taxMode = "flat";
  render();
});

taxValueInput.addEventListener("input", (e) => {
  state.taxValue = Math.max(0, Number(e.target.value) || 0);
  render();
});

extraChargesInput.addEventListener("input", (e) => {
  state.extraCharges = Math.max(0, Number(e.target.value) || 0);
  render();
});

toggleRawBtn.addEventListener("click", () => {
  showRawReceipt = !showRawReceipt;
  render();
});

copyReceiptBtn.addEventListener("click", async () => {
  const summary = calculateBill(state);
  const text = formatReceiptText(summary);
  try {
    await navigator.clipboard.writeText(text);
    copyReceiptBtn.classList.add("is-copied");
    copyBtnLabel.textContent = "Copied!";
    setTimeout(() => {
      copyReceiptBtn.classList.remove("is-copied");
      copyBtnLabel.textContent = "Copy Receipt";
    }, 1800);
  } catch {
    // Fallback: reveal raw text view so user can copy manually
    showRawReceipt = true;
    render();
    copyBtnLabel.textContent = "Select & Copy";
    setTimeout(() => {
      copyBtnLabel.textContent = "Copy Receipt";
    }, 2000);
  }
});

downloadTxtBtn.addEventListener("click", () => {
  const summary = calculateBill(state);
  const text = formatReceiptText(summary);
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const slug = summary.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "receipt";
  link.href = url;
  link.download = `${slug}-receipt.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
});

printReceiptBtn.addEventListener("click", () => {
  window.print();
});

loadSampleBtn.addEventListener("click", () => {
  state = createSampleSession();
  newItemAssigneeIds = new Set(state.participants.map((p) => p.id));
  render();
});

resetBtn.addEventListener("click", () => {
  state = createEmptySession();
  newItemAssigneeIds.clear();
  render();
});

// Initial render
render();
