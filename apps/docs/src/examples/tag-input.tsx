import { TagInput } from "@voidmix/ui/components/tag-input";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[420px]">
      <TagInput
        label="Invite reviewers"
        hint="Press Enter, comma or paste a list of email addresses."
        defaultValue={["maya@acme.com", "jonas@acme.com"]}
        placeholder="teammate@acme.com"
        avatar
        splitOnSpace
        max={6}
        validate={(tag) => (EMAIL_RE.test(tag) ? true : "Enter a valid email address")}
        onChange={(tags) =>
          console.log(`${tags.length} reviewer${tags.length === 1 ? "" : "s"} selected`)
        }
      />
    </div>
  );
}
