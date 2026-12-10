import { ReactionBar } from "@voidmix/ui/components/reaction-bar";
export default function Example() {
  return (
    <div className="mx-auto flex w-full max-w-[320px] justify-center py-4">
      <ReactionBar
        reactions={{
          like: { count: 128, active: false },
          comment: { count: 24, active: false },
          repost: { count: 9, active: false },
          share: { count: 0, active: false },
        }}
        onReact={(key, state) =>
          console.log(`${key}: ${state.active ? "on" : "off"} (${state.count})`)
        }
      />
    </div>
  );
}
