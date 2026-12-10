import { SourceMap, type SourceDoc } from "@voidmix/ui/components/source-map";
import { DemoGlyph } from "./demo-glyph";
const docs: SourceDoc[] = [
  {
    id: "invoice",
    source: { name: "Gmail", logo: <DemoGlyph name="Gmail" /> },
    title: "Invoice INV-20418 – November retainer",
    meta: "billing@northwind.example · Nov 30",
    text: "Please find attached invoice INV-20418. The total due is $4,280.00, payable by December 15, 2026.",
    fields: [
      {
        id: "invoice",
        label: "invoice_no",
        type: "string",
        value: "INV-20418",
        quote: "invoice INV-20418",
      },
      { id: "amount", label: "amount", type: "number", value: 4280, quote: "$4,280.00" },
      {
        id: "due",
        label: "due_date",
        type: "date",
        value: "2026-12-15",
        quote: "December 15, 2026",
      },
      { id: "po", label: "po_number", type: "string" },
    ],
  },
  {
    id: "dpa",
    source: { name: "Slack", logo: <DemoGlyph name="Slack" /> },
    title: "EU data residency addendum – Vektor GmbH",
    meta: "#legal-deals · Dec 4",
    text: "Vektor GmbH requests EU-only hosting in Frankfurt (eu-central-1) for 180 enterprise seats starting January 1, 2027.",
    fields: [
      {
        id: "customer",
        label: "customer",
        type: "string",
        value: "Vektor GmbH",
        quote: "Vektor GmbH",
      },
      {
        id: "region",
        label: "region",
        type: "string",
        value: "eu-central-1",
        quote: "Frankfurt (eu-central-1)",
      },
      { id: "seats", label: "seats", type: "number", value: 180, quote: "180 enterprise seats" },
      {
        id: "start",
        label: "effective_date",
        type: "date",
        value: "2027-01-01",
        quote: "January 1, 2027",
      },
    ],
  },
];

export default function Example() {
  return (
    <SourceMap
      docs={docs}
      model={{
        id: "field-extractor",
        name: "Field extractor",
        subtitle: "Structured extraction with source spans",
      }}
    />
  );
}
