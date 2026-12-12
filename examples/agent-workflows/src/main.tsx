import { createRoot } from "react-dom/client";
import { Workspace } from "./workspace";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <Workspace
    submit={async () => {
      // Replace this demo transport with an authenticated server request.
      await new Promise((resolve) => setTimeout(resolve, 250));
    }}
  />,
);
