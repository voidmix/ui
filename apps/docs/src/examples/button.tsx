import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import Delete02Icon from "@hugeicons/core-free-icons/Delete02Icon";
import Upload04Icon from "@hugeicons/core-free-icons/Upload04Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
export default function Example() {
  const [uploading, setUploading] = useState(false);

  return (
    <div className="mx-auto flex w-full max-w-[460px] flex-col items-center gap-5 py-3">
      <div className="flex flex-col items-center gap-2">
        <span className="text-xs text-muted-foreground">Styles</span>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button variant="primary" onClick={() => console.log("Saved changes")}>
            Save changes
          </Button>
          <Button variant="secondary" onClick={() => console.log("Secondary action")}>
            Secondary
          </Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost" onClick={() => console.log("Ghost action")}>
            Ghost
          </Button>
          <Button
            variant="destructive"
            icon={<HugeiconsIcon icon={Delete02Icon} size={14} aria-hidden />}
            onClick={() => console.log("Deleted item")}
          >
            Delete
          </Button>
        </div>
      </div>

      <div className="flex flex-col items-center gap-2">
        <span className="text-xs text-muted-foreground">Icons and sizes</span>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            icon={<HugeiconsIcon icon={Add01Icon} size={14} aria-hidden />}
          >
            Add item
          </Button>
          <Button
            variant="primary"
            iconRight={<HugeiconsIcon icon={ArrowRight01Icon} size={14} aria-hidden />}
          >
            Continue
          </Button>
          <Button size="lg" variant="secondary">
            Large
          </Button>
        </div>
      </div>

      <div className="flex flex-col items-center gap-2">
        <span className="text-xs text-muted-foreground">Feedback and states</span>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            variant="secondary"
            icon={<HugeiconsIcon icon={Copy01Icon} size={14} aria-hidden />}
            onClick={() => console.log("Copied link")}
          >
            Copy link
          </Button>
          <Button
            variant="secondary"
            aria-label="Copy"
            icon={<HugeiconsIcon icon={Copy01Icon} size={14} aria-hidden />}
            onClick={() => console.log("Copied")}
          />
          <Button
            variant="secondary"
            loading={uploading}
            icon={<HugeiconsIcon icon={Upload04Icon} size={14} aria-hidden />}
            onClick={() => {
              setUploading(true);
              window.setTimeout(() => {
                setUploading(false);
                console.log("File uploaded");
              }, 1200);
            }}
          >
            {uploading ? "Uploading…" : "Upload file"}
          </Button>
          <Button variant="secondary" disabled>
            Disabled
          </Button>
        </div>
      </div>
    </div>
  );
}
