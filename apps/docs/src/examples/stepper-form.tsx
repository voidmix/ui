import {
  StepperChoices,
  StepperField,
  StepperForm,
  StepperInput,
  StepperReview,
  StepperSuccess,
  StepperTags,
  type Step,
} from "@voidmix/ui/components/stepper-form";
import { Button } from "@voidmix/ui/components/button";
type WorkspaceValues = {
  name: string;
  slug: string;
  invites: string[];
  plan: string;
};

const STEPS: Step<WorkspaceValues>[] = [
  {
    id: "workspace",
    title: "Workspace",
    heading: "Name your workspace",
    description: "This is where your team's projects live.",
    validate: (v) => ({
      name: v.name.trim() ? undefined : "Enter a workspace name",
      slug: /^[a-z0-9-]+$/.test(v.slug.trim())
        ? undefined
        : "Use lowercase letters, numbers and dashes",
    }),
    render: ({ values, setValues }) => (
      <div className="grid gap-3">
        <StepperField name="name" label="Workspace name">
          <StepperInput
            placeholder="Acme Inc."
            value={values.name}
            onChange={(e) => {
              const name = e.target.value;
              const slug = name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, "");
              setValues({ name, slug });
            }}
          />
        </StepperField>
        <StepperField
          name="slug"
          label="Workspace URL"
          hint="Lowercase letters, numbers and dashes"
        >
          <StepperInput
            prefix="affect.app/"
            placeholder="acme"
            value={values.slug}
            onChange={(e) => setValues({ slug: e.target.value })}
          />
        </StepperField>
      </div>
    ),
  },
  {
    id: "team",
    title: "Team",
    heading: "Invite your team",
    description: "Add teammates now or skip and invite them later.",
    render: ({ values, setValues }) => (
      <StepperField name="invites" label="Email addresses" optional>
        <StepperTags
          value={values.invites}
          onChange={(invites) => setValues({ invites })}
          placeholder="maya@acme.com"
        />
      </StepperField>
    ),
  },
  {
    id: "plan",
    title: "Plan",
    heading: "Choose a plan",
    description: "You can switch or cancel any time.",
    render: ({ values, setValues }) => (
      <StepperChoices
        label="Plan"
        value={values.plan}
        onChange={(plan) => setValues({ plan })}
        options={[
          {
            value: "starter",
            title: "Starter",
            aside: "Free",
            description: "Up to 3 agents and 1k runs/mo",
          },
          {
            value: "pro",
            title: "Pro",
            badge: "Popular",
            aside: "$29/mo",
            description: "Unlimited agents and SSO",
          },
        ]}
      />
    ),
  },
  {
    id: "review",
    title: "Review",
    heading: "Ready to create",
    description: "Double-check your workspace settings before launching.",
    render: ({ values, goTo }) => (
      <StepperReview
        onEdit={goTo}
        rows={[
          { label: "Workspace", value: values.name || "Acme Inc.", step: "workspace" },
          { label: "URL", value: `affect.app/${values.slug || "acme"}`, step: "workspace" },
          {
            label: "Invites",
            value: values.invites.length ? values.invites.join(", ") : "None yet",
            step: "team",
          },
          {
            label: "Plan",
            value: values.plan === "pro" ? "Pro ($29/mo)" : "Starter (Free)",
            step: "plan",
          },
        ]}
      />
    ),
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[460px]">
      <StepperForm
        steps={STEPS}
        initialValues={{ name: "Acme Inc.", slug: "acme", invites: ["maya@acme.com"], plan: "pro" }}
        submitLabel="Create workspace"
        onComplete={(values) => console.log(`Created workspace ${values.name}`)}
        success={(values, reset) => (
          <StepperSuccess
            title={`${values.name} is ready`}
            description={`Live at affect.app/${values.slug} on the ${values.plan} plan.`}
          >
            <Button variant="secondary" size="sm" onClick={reset}>
              Start over
            </Button>
          </StepperSuccess>
        )}
      />
    </div>
  );
}
