import { EmailDraft } from "@voidmix/ui/components/email-draft";
export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[540px]">
      <EmailDraft
        reference="INV-2026-0419"
        account="Northwind Labs"
        amount="$8,900 / yr"
        status="Renewal in 12 days"
        agent="Billing assistant"
        attachment="northwind-growth-renewal-2026.pdf"
        link={{ label: "Review quote →", href: "#quote" }}
        onSend={({ to }) => console.log(`Sent renewal email to ${to.email}`)}
        onDiscard={() => console.log("Draft discarded")}
      />
    </div>
  );
}
