import { ConversationToWorkflowScreen } from "../screens/conversation-to-workflow";
import { SAMPLE_PROMPT } from "../screens/internal/workflow-example";

export default function Example() {
  return (
    <ConversationToWorkflowScreen
      prompt={SAMPLE_PROMPT}
      onNavigate={(label: string) => console.log(label)}
    />
  );
}
