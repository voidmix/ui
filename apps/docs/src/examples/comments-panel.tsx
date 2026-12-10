import { CommentsPanel, type PanelComment } from "@voidmix/ui/components/comments-panel";
const NOW = Date.now();

const COMMENTS: PanelComment[] = [
  {
    id: "c1",
    author: { name: "Noor Ellis" },
    createdAt: NOW - 4 * 60_000,
    text: "/edit Move the subtitle at 04:22 above the film’s handwritten date.",
  },
  {
    id: "c2",
    author: { name: "Milo Tan" },
    createdAt: NOW - 19 * 60_000,
    text: "I compared the two audio tracks. Keep the original projector sound for rehearsal.",
  },
  {
    id: "c3",
    author: { name: "Inez Duarte" },
    createdAt: NOW - 44 * 60_000,
    text: "/edit Replace the 24 fps proxy reference with the 23.976 fps source scan.",
  },
  {
    id: "c4",
    author: { name: "Farah Chen" },
    createdAt: NOW - 2 * 3600_000,
    text: "The archive copy is indexed. The Station Voices credit still needs the contributor’s signature.",
  },
  {
    id: "c5",
    author: { name: "Noor Ellis" },
    createdAt: NOW - 3 * 3600_000,
    text: "I’ve reserved the small projection room for the Saturday cue check.",
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[400px]">
      <CommentsPanel
        title="Rehearsal notes"
        comments={COMMENTS}
        currentUser={{ name: "Noor Ellis" }}
        onRunEdit={async (comment) => {
          await new Promise((r) => setTimeout(r, 900));
          console.log(`Applied edit: ${comment.text}`);
        }}
        onAdd={(comment) => console.log(`Added comment: ${comment.text}`)}
      />
    </div>
  );
}
