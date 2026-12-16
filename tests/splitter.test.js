import test from "node:test";
import assert from "node:assert/strict";
import {
  toCents,
  formatMoney,
  splitEvenly,
  calculateBill,
  formatReceiptText,
} from "../src/splitter.js";

test("splitEvenly distributes remainders deterministically so sum matches total", () => {
  assert.deepEqual(splitEvenly(1000, 3), [334, 333, 333]);
  assert.deepEqual(splitEvenly(100, 4), [25, 25, 25, 25]);
  assert.deepEqual(splitEvenly(0, 3), [0, 0, 0]);
  assert.deepEqual(splitEvenly(500, 0), []);
});

test("calculateBill splits shared items, individual dishes, and even taxes/extras", () => {
  const session = {
    title: "Evening Canteen Run",
    currency: "INR",
    participants: [
      { id: "p1", name: "Aarav" },
      { id: "p2", name: "Priya" },
      { id: "p3", name: "Kabir" },
    ],
    items: [
      { id: "i1", name: "Masala Chai", price: 20, qty: 3, assigneeIds: ["p1", "p2", "p3"] }, // 60 -> 20 each
      { id: "i2", name: "Paneer Roll", price: 90, qty: 1, assigneeIds: ["p1"] }, // 90 -> p1
      { id: "i3", name: "Loaded Fries", price: 100, qty: 1, assigneeIds: ["p2", "p3"] }, // 100 -> 50 each
    ],
    taxMode: "percent",
    taxValue: 5, // 5% of 250 = 12.50 -> 1250 cents -> 417, 417, 416
    extraCharges: 30, // 3000 cents -> 1000 each
  };

  const result = calculateBill(session);

  assert.equal(result.subtotalCents, 25000);
  assert.equal(result.taxCents, 1250);
  assert.equal(result.extraChargesCents, 3000);
  assert.equal(result.grandTotalCents, 29250);
  assert.equal(result.assignedTotalCents, 29250);
  assert.equal(result.unassignedItems.length, 0);

  const [aarav, priya, kabir] = result.perPerson;
  assert.equal(aarav.itemsSubtotalCents, 11000);
  assert.equal(aarav.taxShareCents, 417);
  assert.equal(aarav.extraShareCents, 1000);
  assert.equal(aarav.totalCents, 12417);

  assert.equal(priya.itemsSubtotalCents, 7000);
  assert.equal(priya.taxShareCents, 417);
  assert.equal(priya.extraShareCents, 1000);
  assert.equal(priya.totalCents, 8417);

  assert.equal(kabir.itemsSubtotalCents, 7000);
  assert.equal(kabir.taxShareCents, 416);
  assert.equal(kabir.extraShareCents, 1000);
  assert.equal(kabir.totalCents, 8416);

  assert.equal(aarav.totalCents + priya.totalCents + kabir.totalCents, result.grandTotalCents);
});

test("calculateBill tracks unassigned items separately without losing grand total", () => {
  const result = calculateBill({
    currency: "USD",
    participants: [{ id: "p1", name: "Alex" }],
    items: [
      { id: "i1", name: "Coffee", price: 4.5, qty: 1, assigneeIds: ["p1"] },
      { id: "i2", name: "Muffin", price: 3.5, qty: 1, assigneeIds: [] },
    ],
    taxMode: "flat",
    taxValue: 1,
    extraCharges: 0,
  });

  assert.equal(result.unassignedItems.length, 1);
  assert.equal(result.unassignedItems[0].name, "Muffin");
  assert.equal(result.subtotalCents, 800);
  assert.equal(result.grandTotalCents, 900);
  assert.equal(result.assignedTotalCents, 550);
});

test("formatReceiptText produces a clean thermal-style summary", () => {
  const summary = calculateBill({
    title: "Canteen Pizza",
    currency: "INR",
    participants: [
      { id: "p1", name: "Riya" },
      { id: "p2", name: "Dev" },
    ],
    items: [{ id: "i1", name: "Margherita Pizza", price: 200, qty: 1, assigneeIds: ["p1", "p2"] }],
    taxMode: "flat",
    taxValue: 20,
    extraCharges: 10,
  });

  const text = formatReceiptText(summary, "16 Dec 2026");
  assert.match(text, /CANTEEN PIZZA/);
  assert.match(text, /Margherita Pizza/);
  assert.match(text, /GRAND TOTAL\s+₹230\.00/);
  assert.match(text, /RIYA\s+₹115\.00/);
  assert.match(text, /DEV\s+₹115\.00/);
});

test("toCents and formatMoney handle invalid and edge values safely", () => {
  assert.equal(toCents("12.345"), 1235);
  assert.equal(toCents("-5"), 0);
  assert.equal(toCents("abc"), 0);
  assert.equal(formatMoney(1235, "USD"), "$12.35");
});
