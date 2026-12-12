import { useRef, useState } from "react";
import { Form, FormSubmit, type FormErrors } from "../../src/components/form";
import { FormField } from "../../src/components/form-field";
import { TextField } from "../../src/components/text-field";
import { Select } from "../../src/components/select";
import { AlertDialog, Dialog } from "../../src/components/dialog";
import { DataTable, type DataColumn } from "../../src/components/data-table";
import { Pagination } from "../../src/components/pagination";
import { Breadcrumb } from "../../src/components/breadcrumb";
import { OverlayContainer } from "../../src/ui/overlay-container";

const columns: DataColumn[] = [
  { key: "name", label: "Name" },
  { key: "city", label: "City" },
];
const rows = [
  { id: "1", name: "Jo", city: "Paris" },
  { id: "2", name: "Bo", city: "Rome" },
];
export function Foundations() {
  const scope = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(3);
  const [size, setSize] = useState(10);
  const [submitted, setSubmitted] = useState("");
  const finish = useRef<() => void>(() => {});
  const [role, setRole] = useState<string | null>(null);
  return (
    <section
      data-testid="workspace"
      ref={scope}
      className="mx-auto grid max-w-4xl grid-cols-1 gap-4 p-4"
    >
      <OverlayContainer value={scope}>
        <h1>Workspace</h1>
        <Breadcrumb
          maxItems={2}
          items={[
            { label: "A-very-long-workspace-name-that-must-shrink", href: "#home" },
            { label: "Staff", href: "#staff" },
            { label: "Teammates" },
          ]}
        />
        <h2>Team settings</h2>
        <Dialog title="Edit member" trigger={<button>Edit member</button>} initialFocus={input}>
          <Form
            className="grid gap-3"
            validate={(data) => ({ role: data.get("role") ? undefined : "Choose a role" })}
            onSubmitData={(data) => setSubmitted(JSON.stringify(Object.fromEntries(data)))}
          >
            <p id="note">Members only</p>
            <FormField label="Full name" required hint="Enter your full name">
              <TextField ref={input} clearable name="name" placeholder="Example" />
            </FormField>
            <FormField label="Team role" name="role" required>
              <Select
                value={role}
                onChange={setRole}
                aria-describedby="note"
                hint="Visible to members"
                options={[
                  { value: "editor", label: "Editor" },
                  { value: "viewer", label: "Viewer" },
                ]}
              />
            </FormField>
            <input type="hidden" name="ignored" value="skip" disabled />
            <FormSubmit name="intent" value="apply">
              Apply
            </FormSubmit>
            <output>{submitted}</output>
          </Form>
        </Dialog>
        <AlertDialog
          title="Confirm change"
          trigger={<button>Review</button>}
          open={open}
          onOpenChange={setOpen}
          onConfirm={() =>
            new Promise<void>((resolve) => {
              finish.current = resolve;
            })
          }
        >
          <button onClick={() => setOpen(false)}>Close externally</button>
          <button onClick={() => finish.current()}>Finish old save</button>
        </AlertDialog>
        <ProfileForm />
        <DataTable title="Members" rows={rows} columns={columns} />
        <button>After table</button>
        <Pagination
          total={151}
          page={page}
          pageSize={size}
          pageSizes={[10, 25]}
          onPageChange={setPage}
          onPageSizeChange={setSize}
        />
      </OverlayContainer>
    </section>
  );
}

function ProfileForm() {
  const [count, setCount] = useState(0);
  const [aborts, setAborts] = useState(0);
  const finish = useRef<() => void>(() => {});
  return (
    <>
      <Form
        aria-label="Profile"
        className="grid gap-2"
        submitError="Save failed"
        validate={(data) => ({
          confirm: data.get("confirm") !== data.get("handle") ? "Must match" : undefined,
        })}
        onSubmitData={(data, signal) => {
          setCount((n) => n + 1);
          if (data.get("handle") === "fail") return Promise.reject(new Error("Private error"));
          signal.addEventListener("abort", () => setAborts((n) => n + 1));
          return new Promise<FormErrors>((resolve) => {
            finish.current = () => resolve({ handle: "Handle already used" });
          });
        }}
      >
        <FormField label="Handle" name="handle" required>
          <TextField />
        </FormField>
        <FormField label="Repeat handle" name="confirm">
          {({ id, name, labelId, "aria-invalid": invalid, "aria-describedby": describedBy }) => (
            <input
              id={id}
              name={name}
              aria-labelledby={labelId}
              aria-invalid={invalid}
              aria-describedby={describedBy}
            />
          )}
        </FormField>
        <FormSubmit>Save profile</FormSubmit>
        <button type="reset">Reset profile</button>
        <output>
          {count} attempts, {aborts} aborted
        </output>
      </Form>
      <button onClick={() => finish.current()}>Complete request</button>
    </>
  );
}
