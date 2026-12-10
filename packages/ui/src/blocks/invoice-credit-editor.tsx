"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "../lib/utils";

export type DocParty = { name: string; lines: string[] };
type View = "invoice" | "credit";
const views: View[] = ["invoice", "credit"];

export type InvoiceLine = {
  id: string;
  name: string;
  qty: number;
  rate: number;
  tax: number;
  group?: string;
};

export type InvoiceCreditEditorProps = {
  seller?: DocParty;
  buyer?: DocParty;
  invoiceNo?: string;
  creditNo?: string;
  invoiceDate?: string;
  dueDate?: string;
  period?: string;
  lines?: InvoiceLine[];
  currency?: string;

  onIssue?: (credits: Record<string, number>, total: number) => void;
  className?: string;
};

const defaultLines: InvoiceLine[] = [
  { id: "plan", name: "Growth plan", qty: 1, rate: 1250, tax: 0.2 },
  { id: "seats", name: "Extra seats", qty: 12, rate: 40, tax: 0.2 },
  {
    id: "api",
    name: "API calls (per 1k)",
    qty: 18420,
    rate: 0.42,
    tax: 0.2,
    group: "Metered usage",
  },
];

const BTN_CLASS =
  "m-0 inline-flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-border/70 bg-card px-2.5 font-[inherit] text-[13px] leading-5 font-medium whitespace-nowrap text-foreground shadow-xs transition-[box-shadow,transform] duration-160 ease-in-out [-webkit-tap-highlight-color:transparent] motion-safe:animate-[fade-in_240ms_ease_both] hover:shadow-card active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:px-3.5 forced-colors:border-[ButtonText] [&_svg]:text-muted-foreground";

const SEG_BTN_CLASS =
  "relative m-0 h-7 cursor-pointer rounded-sm border-0 bg-transparent px-3 font-[inherit] text-[13px] leading-5 font-medium whitespace-nowrap text-muted-foreground transition-colors duration-200 ease-in-out [-webkit-tap-highlight-color:transparent] aria-selected:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none @max-[400px]/ivc:px-2 [@media(pointer:coarse)]:h-9";

const SHEET_BASE_CLASS =
  "col-start-1 row-start-1 min-w-0 rounded-[calc(var(--radius)+2px)] border border-border/70 bg-card px-9 pt-8 pb-7 shadow-card [transition:transform_620ms_cubic-bezier(0.22,1,0.36,1),opacity_420ms_ease] @max-[560px]/ivc:px-5 @max-[560px]/ivc:pt-6 @max-[560px]/ivc:pb-5 @max-[400px]/ivc:px-4 @max-[400px]/ivc:pt-5 @max-[400px]/ivc:pb-4 motion-reduce:!transition-none forced-colors:border-[CanvasText]";

const SHEET_HIDDEN_CLASS =
  "pointer-events-none z-0 origin-top -translate-y-3 scale-[0.965] [&>*]:opacity-0 [&>*]:[transition:opacity_200ms_ease] motion-reduce:[&>*]:!transition-none";

const SHEET_ACTIVE_CLASS =
  "z-[1] [&>*]:opacity-100 [&>*]:[transition:opacity_360ms_ease_200ms] motion-reduce:[&>*]:!transition-none";

const LABEL_CLASS =
  "mt-0 mb-2 text-[10px] leading-4 font-medium tracking-[0.5px] text-muted-foreground uppercase";

const CROW_BASE_CLASS =
  "grid min-h-12 grid-cols-[16px_minmax(0,1fr)_auto_minmax(min-content,0.8fr)] items-center gap-3 transition-opacity duration-[220ms] ease-in-out motion-reduce:transition-none @max-[560px]/ivc:grid-cols-[16px_minmax(0,1fr)_minmax(min-content,0.9fr)] @max-[400px]/ivc:gap-2.5 [@media(pointer:coarse)]:min-h-14 [@media(pointer:coarse)]:grid-cols-[20px_minmax(0,1fr)_auto_minmax(min-content,0.8fr)] [@media(pointer:coarse)]:@max-[560px]/ivc:grid-cols-[20px_minmax(0,1fr)_minmax(min-content,0.9fr)]";

export function InvoiceCreditEditor({
  seller = {
    name: "Lumen Labs, Inc.",
    lines: ["48 Harbour Street", "Bristol", "BS1 4RN", "United Kingdom"],
  },
  buyer = {
    name: "Northwind Logistics GmbH",
    lines: ["Speicherstraße 12", "Hamburg", "20457", "Germany"],
  },
  invoiceNo = "INV-2041",
  creditNo = "CN-0117",
  invoiceDate = "1 Oct 2026",
  dueDate = "31 Oct 2026",
  period = "1 Sep – 30 Sep 2026",
  lines = defaultLines,
  currency = "$",
  onIssue,
  className,
}: InvoiceCreditEditorProps) {
  const [view, setView] = useState<View>("invoice");
  const id = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const issueBox = useRef<HTMLDivElement>(null);
  const focusIssue = useRef(false);

  const show = (v: View, focus = false) => {
    setView(v);
    if (focus) tabs.current[views.indexOf(v)]?.focus();
  };

  const onTabKey = (e: KeyboardEvent) => {
    const i = views.indexOf(view);
    const n = views.length;
    const next =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? (i + 1) % n
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? (i - 1 + n) % n
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? n - 1
              : -1;
    if (next < 0) return;
    e.preventDefault();
    show(views[next], true);
  };
  const [pickedState, setPicked] = useState<Record<string, boolean>>({});
  const [creditState, setCredit] = useState<Record<string, number>>({});
  const [issued, setIssued] = useState(false);

  const isPicked = (l: InvoiceLine) => pickedState[l.id] ?? true;
  const creditOf = (l: InvoiceLine) => creditState[l.id] ?? lineTotal(l);

  const fmt = moneyFormat(currency);
  const money = (n: number, sign = false) =>
    Number.isFinite(n) ? `${(sign ? n > 0 : n < 0) ? "-" : ""}${fmt.format(Math.abs(n))}` : "—";

  const rate = (n: number) =>
    Number.isFinite(n) ? `${n < 0 ? "-" : ""}${fmt.precise(Math.abs(n))}` : "—";

  const subtotal = lines.reduce((s, l) => s + lineTotal(l), 0);
  const tax = lines.reduce((s, l) => s + lineTotal(l) * fin(l.tax), 0);
  const total = subtotal + tax;

  const cSub = lines.reduce((s, l) => s + (isPicked(l) ? creditOf(l) : 0), 0);
  const cTax = lines.reduce((s, l) => s + (isPicked(l) ? creditOf(l) * fin(l.tax) : 0), 0);
  const cTotal = cSub + cTax;

  useEffect(() => {
    if (!focusIssue.current) return;
    focusIssue.current = false;
    issueBox.current?.querySelector("button")?.focus();
  }, [issued]);

  const issue = () => {
    focusIssue.current = true;
    setIssued(true);
    onIssue?.(
      Object.fromEntries(lines.filter(isPicked).map((l) => [l.id, creditOf(l)])),
      round(cTotal),
    );
  };

  const groups = [...new Set(lines.map((l) => l.group ?? ""))];
  const wide = lines.some((l) => rate(l.rate).length + money(round(l.qty * l.rate)).length > 20);

  return (
    <section
      data-slot="invoice-credit"
      className={cn(
        "@container/ivc box-border w-full max-w-[760px] font-sans text-[13px] leading-5 text-foreground antialiased",
        className,
      )}
      data-view={view}
    >
      <div
        data-slot="invoice-credit-bar"
        className="mb-3 flex flex-wrap items-center justify-between gap-2"
      >
        <div
          data-slot="invoice-credit-seg"
          className="relative grid grid-cols-2 rounded-md bg-muted p-0.5"
          role="tablist"
          aria-label="Document"
          onKeyDown={onTabKey}
        >
          <span
            data-slot="invoice-credit-seg-thumb"
            className={cn(
              "absolute top-0.5 start-0.5 h-[calc(100%-4px)] w-[calc(50%-2px)] rounded-sm bg-card shadow-xs transition-transform duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
              view === "credit" && "translate-x-full [&:dir(rtl)]:-translate-x-full",
            )}
            aria-hidden="true"
          />
          <button
            ref={(el) => {
              tabs.current[0] = el;
            }}
            type="button"
            role="tab"
            id={`${id}-tab-invoice`}
            aria-selected={view === "invoice"}
            aria-controls={`${id}-invoice`}
            tabIndex={view === "invoice" ? 0 : -1}
            className={SEG_BTN_CLASS}
            onClick={() => setView("invoice")}
          >
            Invoice
          </button>
          <button
            ref={(el) => {
              tabs.current[1] = el;
            }}
            type="button"
            role="tab"
            id={`${id}-tab-credit`}
            aria-selected={view === "credit"}
            aria-controls={`${id}-credit`}
            tabIndex={view === "credit" ? 0 : -1}
            className={SEG_BTN_CLASS}
            onClick={() => setView("credit")}
          >
            Credit note
          </button>
        </div>
        <div data-slot="invoice-credit-actions" className="flex min-w-0 gap-2">
          <button
            type="button"
            className={cn(BTN_CLASS, "@max-[560px]/ivc:hidden @max-[400px]/ivc:px-2")}
            title="Demo – connect your own PDF export"
            aria-description="Demo – connect your own PDF export"
          >
            <Icon d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14" />
            PDF
          </button>
          {view === "invoice" && (
            <button
              type="button"
              className={cn(BTN_CLASS, "@max-[400px]/ivc:px-2")}
              onClick={() => show("credit", true)}
            >
              <Icon d="M9 14 4.5 9.5 9 5M4.5 9.5h10a5 5 0 0 1 0 10H12" />
              Credit invoice
            </button>
          )}
        </div>
      </div>

      <div data-slot="invoice-credit-stack" className="relative grid pt-3">
        <article
          data-slot="invoice-credit-sheet"
          className={cn(
            SHEET_BASE_CLASS,
            view === "invoice" ? SHEET_ACTIVE_CLASS : SHEET_HIDDEN_CLASS,
          )}
          data-doc="invoice"
          id={`${id}-invoice`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-invoice`}
          aria-hidden={view !== "invoice"}
          inert={view !== "invoice" || undefined}
        >
          <header
            data-slot="invoice-credit-head"
            className="mb-8 flex items-start justify-between gap-4 @max-[560px]/ivc:mb-6 @max-[560px]/ivc:flex-col-reverse @max-[560px]/ivc:gap-3"
          >
            <div className="max-w-full flex-none">
              <p className="m-0 text-[24px] leading-8 font-medium tracking-[-0.24px] text-foreground tabular-nums wrap-anywhere">
                {money(total)}
              </p>
              <p className="mt-1 mb-0 flex min-h-5 flex-wrap items-center gap-x-3 gap-y-1 text-[12px] leading-4 text-muted-foreground tabular-nums">
                {dueDate && <span>Due {dueDate}</span>}
                <a
                  href="#pay"
                  className="rounded-[2px] font-medium text-info no-underline hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  onClick={(e) => e.preventDefault()}
                >
                  Pay online
                </a>
              </p>
            </div>
            <Brand name={seller.name} />
          </header>

          {(hasParty(seller) || hasParty(buyer)) && (
            <div
              data-slot="invoice-credit-parties"
              className="mb-7 grid grid-cols-2 gap-6 @max-[560px]/ivc:mb-6 @max-[560px]/ivc:grid-cols-1 @max-[560px]/ivc:gap-4"
            >
              {hasParty(seller) && <Party title="From" party={seller} />}
              {hasParty(buyer) && <Party title="To" party={buyer} />}
            </div>
          )}

          <Terms
            rows={[
              [
                "Invoice no",
                <span
                  key="invoice-no"
                  className="rounded-[2px] text-start font-medium text-info tabular-nums"
                >
                  {invoiceNo}
                </span>,
              ],
              ["Invoice date", invoiceDate],
              ["Due date", dueDate],
              ["Billing period", period],
            ]}
          />

          <table
            data-slot="invoice-credit-table"
            className={cn(
              "w-full border-collapse [&_tbody_tr:first-child_td]:h-11 [&_tbody_tr:first-child_td]:pt-3.5 [&_td]:h-10 [&_td]:px-0 [&_td]:py-2.5 [&_td]:text-muted-foreground [&_td]:tabular-nums [&_td+td]:ps-3 [&_th]:h-8 [&_th]:px-0 [&_th]:pt-0 [&_th]:pb-2 [&_th]:text-start [&_th]:align-bottom [&_th]:text-[10px] [&_th]:leading-4 [&_th]:font-medium [&_th]:tracking-[0.5px] [&_th]:text-muted-foreground [&_th]:uppercase [&_th]:shadow-[inset_0_-0.5px_0_var(--border)] [&_th+th]:ps-3",
              wide && "@min-[561px]/ivc:[&_td+td]:ps-5 @min-[561px]/ivc:[&_th+th]:ps-5",
            )}
            data-wide={wide ? "" : undefined}
          >
            <thead>
              <tr>
                <th>Name</th>
                <th>Qty</th>
                <th className="whitespace-nowrap !text-end @max-[560px]/ivc:hidden">Rate</th>
                <th className="whitespace-nowrap !text-end @max-[560px]/ivc:hidden">Tax</th>
                <th className="whitespace-nowrap !text-end">Price</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <GroupRows key={g || "base"} title={g}>
                  {lines
                    .filter((l) => (l.group ?? "") === g)
                    .map((l) => (
                      <tr key={l.id} data-indent={g ? "" : undefined}>
                        <td className={cn("!text-foreground wrap-anywhere", g && "!ps-4")}>
                          {l.name}
                        </td>
                        <td className="whitespace-nowrap">
                          {Number.isFinite(l.qty) ? qtyFormat.format(l.qty) : "—"}
                        </td>
                        <td className="whitespace-nowrap !text-end @max-[560px]/ivc:hidden">
                          {rate(l.rate)}
                        </td>
                        <td className="whitespace-nowrap !text-end @max-[560px]/ivc:hidden">
                          {Number.isFinite(l.tax) ? taxFormat.format(l.tax) : "—"}
                        </td>
                        <td className="whitespace-nowrap !text-end !text-foreground">
                          {money(round(l.qty * l.rate))}
                        </td>
                      </tr>
                    ))}
                </GroupRows>
              ))}
              {lines.length === 0 && (
                <tr>
                  <td colSpan={5} className="!text-muted-foreground">
                    No lines on this invoice
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <Totals
            rows={[
              ["Subtotal", money(subtotal)],
              ["Tax", money(tax)],
            ]}
            total={["Total", money(total)]}
          />
        </article>

        <article
          data-slot="invoice-credit-sheet"
          className={cn(
            SHEET_BASE_CLASS,
            view === "credit" ? SHEET_ACTIVE_CLASS : SHEET_HIDDEN_CLASS,
          )}
          data-doc="credit"
          id={`${id}-credit`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-credit`}
          aria-hidden={view !== "credit"}
          inert={view !== "credit" || undefined}
        >
          <header
            data-slot="invoice-credit-head"
            className="mb-8 flex items-start justify-between gap-4 @max-[560px]/ivc:mb-6 @max-[560px]/ivc:flex-col-reverse @max-[560px]/ivc:gap-3"
          >
            <div className="max-w-full flex-none">
              <p className="m-0 text-[24px] leading-8 font-medium tracking-[-0.24px] text-foreground tabular-nums wrap-anywhere">
                Credit note
              </p>
              <p className="mt-1 mb-0 flex min-h-5 flex-wrap items-center gap-x-3 gap-y-1 text-[12px] leading-4 text-muted-foreground tabular-nums">
                {money(cTotal)} credited{invoiceDate ? ` on ${invoiceDate}` : ""}
                {issued && (
                  <span
                    data-slot="invoice-credit-badge"
                    className="rounded-[4px] bg-success-soft px-1.5 py-0.5 text-[11px] leading-4 font-medium text-success"
                  >
                    Issued
                  </span>
                )}
              </p>
            </div>
            <Brand name={seller.name} />
          </header>

          <Terms
            rows={[
              [
                "Credit note no",
                <span
                  key="credit-no"
                  className="rounded-[2px] text-start font-medium text-info tabular-nums"
                >
                  {creditNo}
                </span>,
              ],
              [
                "Related invoice",
                <button
                  key="related-invoice"
                  type="button"
                  className="m-0 cursor-pointer rounded-[2px] border-0 bg-transparent p-0 text-start font-[inherit] font-medium text-info tabular-nums [-webkit-tap-highlight-color:transparent] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  onClick={() => show("invoice", true)}
                >
                  {invoiceNo}
                </button>,
              ],
              ["Billing period", period],
              ["Date of issue", invoiceDate],
            ]}
          />

          <div data-slot="invoice-credit-tray" className="m-0">
            <p className="mt-0 mb-1 text-[10px] leading-4 font-medium tracking-[0.5px] text-muted-foreground uppercase">
              Lines to credit
            </p>
            <div className="m-0">
              <div
                className={cn(
                  CROW_BASE_CLASS,
                  "mb-1 min-h-8 text-[12px] leading-4 text-muted-foreground shadow-[inset_0_-0.5px_0_var(--border)] [@media(pointer:coarse)]:min-h-8",
                )}
              >
                <span />
                <span>Name</span>
                <span className="text-end whitespace-nowrap @max-[560px]/ivc:hidden">Total</span>
                <span className="text-end whitespace-nowrap">Credit amount</span>
              </div>
              {lines.length === 0 && (
                <p className="m-0 flex h-12 items-center text-muted-foreground">
                  No lines to credit
                </p>
              )}
              {lines.map((l) => {
                const max = lineTotal(l);
                const on = isPicked(l);
                return (
                  <div
                    key={l.id}
                    data-slot="invoice-credit-row"
                    className={CROW_BASE_CLASS}
                    data-off={on ? undefined : ""}
                  >
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      aria-label={`Credit ${l.name}`}
                      data-slot="invoice-credit-check"
                      className="relative m-0 grid size-4 cursor-pointer place-items-center rounded-[4px] border-0 bg-card p-0 text-info-foreground shadow-[0_0_0_0.5px_var(--input),0_1px_1px_-1px_rgba(0,0,0,0.1),0_1px_2px_0_rgba(0,0,0,0.05)] transition-[background-color,box-shadow] duration-[180ms] ease-in-out [-webkit-tap-highlight-color:transparent] before:absolute before:-inset-2 before:content-[''] aria-checked:bg-info aria-checked:shadow-[0_0_0_0.5px_var(--info)] disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-5 [@media(pointer:coarse)]:rounded-[5px] forced-colors:border forced-colors:border-[ButtonText]"
                      disabled={issued}
                      onClick={() => setPicked((p) => ({ ...p, [l.id]: !p[l.id] }))}
                    >
                      <svg
                        className={cn(
                          "size-3 flex-none fill-none stroke-current stroke-[2] [stroke-dasharray:20] [stroke-linecap:round] [stroke-linejoin:round] transition-[stroke-dashoffset] duration-[260ms] ease-in-out motion-reduce:transition-none [@media(pointer:coarse)]:size-3.5",
                          on ? "[stroke-dashoffset:0]" : "[stroke-dashoffset:20]",
                        )}
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path d="m6 12.5 4 4 8-9" />
                      </svg>
                    </button>
                    <span
                      className={cn(
                        "min-w-0 line-clamp-2 break-words text-foreground",
                        !on && "opacity-45",
                      )}
                      title={l.name}
                    >
                      {l.name}
                    </span>
                    <span
                      className={cn(
                        "text-end whitespace-nowrap text-muted-foreground tabular-nums @max-[560px]/ivc:hidden",
                        !on && "opacity-45",
                      )}
                    >
                      {money(max)}
                    </span>
                    <span className="text-end whitespace-nowrap text-muted-foreground tabular-nums">
                      <Amount
                        value={creditOf(l)}
                        max={max}
                        symbol={fmt.symbol}
                        disabled={!on || issued}
                        label={`Credit amount for ${l.name}`}
                        onChange={(v) => setCredit((c) => ({ ...c, [l.id]: v }))}
                      />
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <Totals
            rows={[
              ["Subtotal", money(cSub)],
              ["Tax", money(cTax)],
            ]}
            total={["Adjustment total", money(cTotal, true)]}
            note={["Applied to invoice", `${money(cTotal, true)}${fmt.code ? ` ${fmt.code}` : ""}`]}
          />

          <div data-slot="invoice-credit-issue" className="mt-6 flex justify-end" ref={issueBox}>
            {issued ? (
              <button
                type="button"
                className={BTN_CLASS}
                onClick={() => {
                  focusIssue.current = true;
                  setIssued(false);
                }}
              >
                Edit credit note
              </button>
            ) : (
              <button
                type="button"
                data-slot="invoice-credit-primary"
                className="m-0 h-7 cursor-pointer rounded-sm border-0 bg-primary px-3 font-[inherit] text-[13px] leading-5 font-medium whitespace-nowrap text-primary-foreground transition-[background-color,opacity,transform] duration-160 ease-in-out [-webkit-tap-highlight-color:transparent] hover:enabled:opacity-90 active:enabled:scale-[0.98] disabled:cursor-default disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:px-3.5 forced-colors:border forced-colors:border-[ButtonText]"
                disabled={cTotal <= 0}
                onClick={issue}
              >
                Issue credit note
              </button>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}

const round = (n: number) => Math.round(n * 100) / 100;

const fin = (n: number) => (Number.isFinite(n) ? n : 0);
const lineTotal = (l: InvoiceLine) => fin(round(l.qty * l.rate));
const hasParty = (p: DocParty) => Boolean(p.name || p.lines.length);
const qtyFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const taxFormat = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 2 });
const plain = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const precise = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

function moneyFormat(currency: string) {
  if (/^[A-Z]{3}$/.test(currency)) {
    try {
      const nf = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        currencyDisplay: "narrowSymbol",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      const fine = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        currencyDisplay: "narrowSymbol",
        minimumFractionDigits: 2,
        maximumFractionDigits: 4,
      });
      const symbol = nf.formatToParts(0).find((p) => p.type === "currency")?.value ?? currency;
      return {
        format: (n: number) => nf.format(n),
        precise: (n: number) => fine.format(n),
        symbol,
        code: currency,
      };
    } catch {}
  }
  return {
    format: (n: number) => `${currency}${plain.format(n)}`,
    precise: (n: number) => `${currency}${precise.format(n)}`,
    symbol: currency,
    code: currency === "$" ? "USD" : "",
  };
}

const Icon = ({ d }: { d: string }) => (
  <svg
    className="size-4 flex-none fill-none stroke-current stroke-[1.5] [stroke-linecap:round] [stroke-linejoin:round]"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);

const Brand = ({ name }: { name: string }) => (
  <span
    data-slot="invoice-credit-brand"
    className="inline-flex max-w-full min-w-0 items-center gap-2 pt-1.5 font-medium whitespace-nowrap text-muted-foreground @max-[560px]/ivc:pt-0"
    title={name || undefined}
  >
    <span
      className="size-5 flex-none rounded-full [background:conic-gradient(from_210deg,var(--info),color-mix(in_srgb,var(--info)_45%,var(--card)),var(--info))] [mask:radial-gradient(circle,transparent_3.5px,#000_4px)] [-webkit-mask:radial-gradient(circle,transparent_3.5px,#000_4px)]"
      aria-hidden="true"
    />
    {name && <span className="min-w-0 truncate">{name}</span>}
  </span>
);

const Party = ({ title, party }: { title: string; party: DocParty }) => (
  <div data-slot="invoice-credit-party" className="min-w-0">
    <p className={LABEL_CLASS}>{title}</p>
    {party.name && <p className="m-0 font-medium text-foreground wrap-anywhere">{party.name}</p>}
    {party.lines.map((l, i) => (
      <p key={i} className="m-0 text-muted-foreground wrap-anywhere">
        {l}
      </p>
    ))}
  </div>
);

const Terms = ({ rows }: { rows: [string, ReactNode][] }) => (
  <div data-slot="invoice-credit-terms" className="mb-7 @max-[560px]/ivc:mb-6">
    <p className={LABEL_CLASS}>Terms</p>
    <dl className="m-0 grid gap-1">
      {rows
        .filter(([, v]) => v !== "" && v != null)
        .map(([k, v]) => (
          <div
            key={k}
            className="grid grid-cols-[140px_minmax(0,1fr)] gap-3 @max-[560px]/ivc:grid-cols-[112px_minmax(0,1fr)]"
          >
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="m-0 min-w-0 text-foreground tabular-nums wrap-anywhere">{v}</dd>
          </div>
        ))}
    </dl>
  </div>
);

const GroupRows = ({ title, children }: { title: string; children: ReactNode }) => (
  <>
    {title && (
      <tr data-slot="invoice-credit-group">
        <td
          colSpan={5}
          className="!pb-0.5 text-[12px] leading-4 font-medium !text-muted-foreground wrap-anywhere"
        >
          {title}
        </td>
      </tr>
    )}
    {children}
  </>
);

const Totals = ({
  rows,
  total,
  note,
}: {
  rows: [string, string][];
  total: [string, string];
  note?: [string, string];
}) => (
  <div data-slot="invoice-credit-totals" className="mt-5 ms-auto grid w-[min(100%,280px)] gap-1.5">
    {rows.map(([k, v]) => (
      <div
        key={k}
        className="flex justify-between gap-4 text-muted-foreground tabular-nums [&>:last-child]:whitespace-nowrap [&>:last-child]:text-foreground"
      >
        <span>{k}</span>
        <span>{v}</span>
      </div>
    ))}
    <div className="mt-1.5 flex justify-between gap-4 pt-3 shadow-[inset_0_0.5px_0_var(--border)] tabular-nums [&>b]:font-medium [&>b]:whitespace-nowrap [&>b]:text-foreground [&>span]:font-medium [&>span]:text-foreground">
      <span>{total[0]}</span>
      <b>{total[1]}</b>
    </div>
    {note && (
      <div className="flex justify-between gap-4 text-[12px] leading-4 text-muted-foreground tabular-nums [&>:last-child]:whitespace-nowrap">
        <span>{note[0]}</span>
        <span>{note[1]}</span>
      </div>
    )}
  </div>
);

function Amount({
  value,
  max,
  symbol,
  disabled,
  label,
  onChange,
}: {
  value: number;
  max: number;
  symbol: string;
  disabled: boolean;
  label: string;
  onChange: (v: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? plain.format(value);
  return (
    <label
      data-slot="invoice-credit-amount"
      className="ms-auto flex h-7 w-[120px] min-w-fit cursor-text items-center justify-end gap-0.5 rounded-sm bg-muted px-2 [transition:box-shadow_160ms_ease,background-color_160ms_ease,opacity_200ms_ease] focus-within:bg-card focus-within:shadow-card data-[disabled]:opacity-50 motion-reduce:transition-none @max-[560px]/ivc:w-[104px] [@media(pointer:coarse)]:h-9 forced-colors:border forced-colors:border-[CanvasText]"
      data-disabled={disabled ? "" : undefined}
    >
      <span className="flex-none text-muted-foreground">{symbol}</span>
      <span
        className="inline-grid min-w-0 text-[13px] leading-5 tabular-nums after:invisible after:col-start-1 after:row-start-1 after:whitespace-pre after:content-[attr(data-value)] [@media(pointer:coarse)]:text-[16px]"
        data-value={shown}
      >
        <input
          className="col-start-1 row-start-1 m-0 w-full min-w-[1ch] border-0 bg-transparent p-0 text-end font-[inherit] text-[13px] leading-5 text-foreground tabular-nums outline-none focus-visible:outline-none [@media(pointer:coarse)]:text-[16px]"
          size={1}
          inputMode="decimal"
          aria-label={label}
          disabled={disabled}
          value={shown}
          onFocus={() => setDraft(String(value))}
          onChange={(e) => setDraft(e.target.value.replace(/[^\d.-]/g, ""))}
          onBlur={() => {
            onChange(
              Math.max(
                Math.min(0, max),
                Math.min(Math.max(0, max), round(parseFloat(draft ?? "") || 0)),
              ),
            );
            setDraft(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();

            if (e.key === "Escape" && draft !== String(value)) {
              e.preventDefault();
              e.stopPropagation();
              setDraft(String(value));
            }
          }}
        />
      </span>
    </label>
  );
}
