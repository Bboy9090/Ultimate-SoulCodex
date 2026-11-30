import { createRoot } from "react-dom/client";
import IChingConsultationCandidate from "../../client/src/components/IChingConsultationCandidate";
const root = document.getElementById("candidate-root");
if(!root) throw new Error("Missing candidate root");
createRoot(root).render(<IChingConsultationCandidate/>);
