import { localCalendarDay, placeName } from "@tobeatraveller/shared";

// A spreadsheet runs what starts like this as a formula, and a trip's title may come from someone
// else's trip. With an apostrophe before it, it is only text.
const FORMULA_START = /^[=+\-@\t\r]/;

const escapeCsvField = (value) => {
  const text = value == null ? "" : String(value);
  const str = FORMULA_START.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

export const buildVanLogCsv = (entriesToExport, t, categoryLabel) => {
  const headers = [
    t("vanLog.dateLabel"), t("vanLog.categoryLabel"), t("vanLog.titleLabel"), t("vanLog.amountLabel"),
    t("vanLog.currencyLabel"), t("vanLog.pricePerLiterLabel"), t("vanLog.locationLabel"),
    t("vanLog.countryLabel"), t("vanLog.notesLabel"), t("vanLog.tripLabel"),
  ];
  const rows = entriesToExport.map((entry) => [
    entry.entryDate ?? "",
    categoryLabel(entry.category),
    entry.title ?? "",
    entry.amount ?? "",
    entry.currency ?? "",
    entry.pricePerLiter ?? "",
    placeName(entry.location),
    entry.location?.country ?? "",
    entry.notes ?? "",
    entry.itinerary?.title ?? "",
  ]);
  return [headers, ...rows].map((row) => row.map(escapeCsvField).join(",")).join("\n");
};

export const downloadVanLogCsv = (content) => {
  const csv = "﻿" + content;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `van-log-${localCalendarDay()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};
