import { Dropzone } from "@voidmix/ui/components/dropzone";
export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[460px]">
      <Dropzone
        accept={[".pdf", ".csv", ".xlsx", ".png", ".md"]}
        maxSize={25 * 1024 * 1024}
        hint="PDF, CSV, XLSX, PNG or Markdown up to 25 MB"
        autoplay
        onChange={(items) =>
          console.log(`${items.length} file${items.length === 1 ? "" : "s"} in queue`)
        }
      />
    </div>
  );
}
