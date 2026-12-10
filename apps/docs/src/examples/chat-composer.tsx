import { ChatComposer } from "@voidmix/ui/components/chat-composer";
export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[540px]">
      <ChatComposer
        placeholder="Start by typing..."
        tray
        onSend={(msg, { model }) => console.log(`Sent to ${model}: ${msg}`)}
        onModelChange={(model) => console.log(`Model switched to ${model.name}`)}
        onConnectApps={() => console.log("Connected workspace apps")}
        onRequestApproval={() => console.log("Approval required before external writes")}
        onSelectProject={() => console.log("Selected folder: Q2 Launch")}
      />
    </div>
  );
}
