import { useRef, useState } from "react";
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
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))));
            }}
          >
            <p id="note">Members only</p>
            <FormField label="Full name" required hint="Enter your full name">
              <TextField ref={input} clearable name="name" placeholder="Example" />
            </FormField>
            <FormField label="Team role" required error={role ? undefined : "Choose a role"}>
              <Select
                name="role"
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
            <button type="submit">Apply</button>
            <output>{submitted}</output>
          </form>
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
