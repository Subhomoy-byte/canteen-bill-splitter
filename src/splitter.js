/**
 * Core bill-splitting logic using integer minor units (paise/cents)
 * to avoid floating-point rounding drift.
 * Works directly in browsers (<script defer>) and Node.js (CommonJS/ESM).
 */
(function (root) {
  const CURRENCIES = {
    INR: { code: "INR", symbol: "₹", label: "₹ INR" },
    USD: { code: "USD", symbol: "$", label: "$ USD" },
    EUR: { code: "EUR", symbol: "€", label: "€ EUR" },
    GBP: { code: "GBP", symbol: "£", label: "£ GBP" },
  };

  function getCurrencySymbol(currencyCode = "INR") {
    return (CURRENCIES[currencyCode] || CURRENCIES.INR).symbol;
  }

  function toCents(amount) {
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return Math.round(num * 100);
  }

  function formatMoney(cents, currencyCode = "INR") {
    const symbol = getCurrencySymbol(currencyCode);
    const safeCents = Number.isFinite(cents) ? Math.round(cents) : 0;
    const sign = safeCents < 0 ? "-" : "";
    const abs = Math.abs(safeCents);
    return `${sign}${symbol}${(abs / 100).toFixed(2)}`;
  }

  function splitEvenly(totalCents, count) {
    if (!Number.isInteger(count) || count <= 0) return [];
    const safeTotal = Math.max(0, Math.round(totalCents));
    const base = Math.floor(safeTotal / count);
    const remainder = safeTotal % count;
    return Array.from({ length: count }, (_, idx) => base + (idx < remainder ? 1 : 0));
  }

  function calculateBill(session) {
    const participants = Array.isArray(session?.participants) ? session.participants : [];
    const items = Array.isArray(session?.items) ? session.items : [];
    const participantIds = new Set(participants.map((p) => p.id));

    const perPersonMap = new Map();
    for (const p of participants) {
      perPersonMap.set(p.id, {
        id: p.id,
        name: p.name,
        items: [],
        itemsSubtotalCents: 0,
        taxShareCents: 0,
        extraShareCents: 0,
        totalCents: 0,
      });
    }

    let subtotalCents = 0;
    const unassignedItems = [];
    const normalizedItems = [];

    for (const item of items) {
      const qty = Math.max(1, Math.floor(Number(item.qty) || 1));
      const unitCents = toCents(item.price);
      const lineTotalCents = unitCents * qty;
      const validAssignees = (Array.isArray(item.assigneeIds) ? item.assigneeIds : []).filter(
        (id) => participantIds.has(id)
      );
      const orderedAssignees = participants
        .filter((p) => validAssignees.includes(p.id))
        .map((p) => p.id);

      subtotalCents += lineTotalCents;

      const normalized = {
        id: item.id,
        name: (item.name || "Unnamed item").trim() || "Unnamed item",
        qty,
        unitCents,
        lineTotalCents,
        assigneeIds: orderedAssignees,
      };
      normalizedItems.push(normalized);

      if (orderedAssignees.length === 0) {
        unassignedItems.push(normalized);
        continue;
      }

      const shares = splitEvenly(lineTotalCents, orderedAssignees.length);
      orderedAssignees.forEach((personId, idx) => {
        const person = perPersonMap.get(personId);
        const shareCents = shares[idx];
        person.items.push({
          itemId: normalized.id,
          name: normalized.name,
          qty: normalized.qty,
          lineTotalCents,
          shareCents,
          sharedWithCount: orderedAssignees.length,
        });
        person.itemsSubtotalCents += shareCents;
      });
    }

    const taxMode = session?.taxMode === "flat" ? "flat" : "percent";
    const rawTaxValue = Math.max(0, Number(session?.taxValue) || 0);
    const taxCents =
      taxMode === "percent"
        ? Math.round((subtotalCents * rawTaxValue) / 100)
        : toCents(rawTaxValue);

    const extraChargesCents = toCents(session?.extraCharges);
    const grandTotalCents = subtotalCents + taxCents + extraChargesCents;

    const count = participants.length;
    if (count > 0) {
      const taxShares = splitEvenly(taxCents, count);
      const extraShares = splitEvenly(extraChargesCents, count);

      participants.forEach((p, idx) => {
        const entry = perPersonMap.get(p.id);
        entry.taxShareCents = taxShares[idx];
        entry.extraShareCents = extraShares[idx];
        entry.totalCents = entry.itemsSubtotalCents + entry.taxShareCents + entry.extraShareCents;
      });
    }

    const perPerson = participants.map((p) => perPersonMap.get(p.id));
    const assignedTotalCents = perPerson.reduce((sum, p) => sum + p.totalCents, 0);

    return {
      currency: CURRENCIES[session?.currency] ? session.currency : "INR",
      title: (session?.title || "Canteen Hangout Bill").trim() || "Canteen Hangout Bill",
      participants,
      items: normalizedItems,
      unassignedItems,
      subtotalCents,
      taxMode,
      taxValue: rawTaxValue,
      taxCents,
      extraChargesCents,
      grandTotalCents,
      assignedTotalCents,
      perPerson,
    };
  }

  function receiptLine(left, right, width = 38) {
    const l = String(left);
    const r = String(right);
    const minGap = 1;
    const maxLeft = Math.max(8, width - r.length - minGap);
    const trimmedLeft = l.length > maxLeft ? `${l.slice(0, maxLeft - 1)}…` : l;
    const spaces = Math.max(minGap, width - trimmedLeft.length - r.length);
    return `${trimmedLeft}${" ".repeat(spaces)}${r}`;
  }

  function formatReceiptText(summary, dateStr = new Date().toLocaleString()) {
    const width = 38;
    const hr = "-".repeat(width);
    const eq = "=".repeat(width);
    const cur = summary.currency;

    const lines = [
      eq,
      summary.title.toUpperCase().slice(0, width).padStart(
        Math.floor((width + Math.min(width, summary.title.length)) / 2)
      ),
      dateStr,
      hr,
      "ITEMS",
    ];

    if (summary.items.length === 0) {
      lines.push("  (No items added)");
    } else {
      for (const item of summary.items) {
        const label = item.qty > 1 ? `${item.qty}x ${item.name}` : item.name;
        lines.push(receiptLine(label, formatMoney(item.lineTotalCents, cur), width));
      }
    }

    lines.push(hr);
    lines.push(receiptLine("Subtotal", formatMoney(summary.subtotalCents, cur), width));
    const taxLabel =
      summary.taxMode === "percent" ? `Tax (${summary.taxValue}%)` : "Taxes";
    lines.push(receiptLine(taxLabel, formatMoney(summary.taxCents, cur), width));
    lines.push(receiptLine("Extra Charges", formatMoney(summary.extraChargesCents, cur), width));
    lines.push(eq);
    lines.push(receiptLine("GRAND TOTAL", formatMoney(summary.grandTotalCents, cur), width));
    lines.push(eq);
    lines.push("");
    lines.push("SPLIT PER PERSON");
    lines.push(hr);

    if (summary.perPerson.length === 0) {
      lines.push("  (No friends added)");
    } else {
      for (const p of summary.perPerson) {
        lines.push(receiptLine(p.name.toUpperCase(), formatMoney(p.totalCents, cur), width));
        for (const item of p.items) {
          const tag = item.sharedWithCount > 1 ? ` (1/${item.sharedWithCount})` : "";
          lines.push(
            receiptLine(`  · ${item.name}${tag}`, formatMoney(item.shareCents, cur), width)
          );
        }
        const evenExtras = p.taxShareCents + p.extraShareCents;
        if (evenExtras > 0) {
          lines.push(receiptLine("  · Tax & Extras (even)", formatMoney(evenExtras, cur), width));
        }
      }
    }

    if (summary.unassignedItems.length > 0) {
      const unassignedTotal = summary.unassignedItems.reduce(
        (sum, item) => sum + item.lineTotalCents,
        0
      );
      lines.push(hr);
      lines.push(receiptLine("UNASSIGNED ITEMS", formatMoney(unassignedTotal, cur), width));
    }

    lines.push(hr);
    lines.push("   THANK YOU! SPLIT WITH CANTEENSPLIT");
    lines.push(eq);

    return lines.join("\n");
  }

  const api = {
    CURRENCIES,
    getCurrencySymbol,
    toCents,
    formatMoney,
    splitEvenly,
    calculateBill,
    formatReceiptText,
  };

  root.CanteenSplitter = api;
  if (typeof module === "object" && module && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
