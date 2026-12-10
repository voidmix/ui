import { Combobox, type ComboboxOption } from "@voidmix/ui/components/combobox";

const reviewers: ComboboxOption[] = [
  ["Maya Chen", "Product Designer", "Design"],
  ["Jonas Weber", "Design Lead", "Design"],
  ["Priya Raman", "Brand Designer", "Design"],
  ["Sara Okafor", "Staff Engineer", "Engineering"],
  ["Leo Martins", "Frontend", "Engineering"],
  ["Nina Petrova", "Backend", "Engineering"],
  ["Tom Becker", "iOS", "Engineering"],
  ["Elif Yilmaz", "Head of Product", "Product"],
  ["Daniel Kim", "Product Manager", "Product"],
  ["Lucas Moreau", "Product Analyst", "Product"],
].map(([label, hint, group]) => ({
  value: label,
  label,
  hint,
  group,
  avatar: true,
  keywords: hint + " " + group,
}));

export default function Example() {
  return (
    <div className="mx-auto min-h-[380px] w-full max-w-[360px]">
      <Combobox
        label="Reviewers"
        options={reviewers}
        multiple
        defaultOpen
        placeholder="Add reviewers…"
      />
    </div>
  );
}
