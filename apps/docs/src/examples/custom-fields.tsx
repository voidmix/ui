import { CustomFields, type CustomFieldItem } from "@voidmix/ui/components/custom-fields";

const INITIAL_FIELDS: CustomFieldItem[] = [
  { id: "arr", label: "Annual contract value", type: "currency", value: "48000" },
  { id: "renewal", label: "Renewal date", type: "date", value: "2027-03-01" },
  {
    id: "tier",
    label: "Support tier",
    type: "select",
    value: "enterprise",
    options: [
      { value: "standard", label: "Standard (24h)" },
      { value: "priority", label: "Priority (4h)" },
      { value: "enterprise", label: "Enterprise (1h)" },
    ],
  },
  { id: "sso", label: "SSO enforced", type: "boolean", value: true },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[600px]">
      <CustomFields title="Account attributes" defaultFields={INITIAL_FIELDS} />
    </div>
  );
}
