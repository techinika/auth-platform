import { AlertTriangle } from "lucide-react";

export const InstructionBox = ({ text }: { text: string }) => (
  <div className="p-4 bg-yellow-50 text-yellow-800 rounded-lg border border-yellow-200 flex items-start space-x-3">
    <AlertTriangle className="h-5 w-5 flex-shrink-0 mt-0.5 text-yellow-600" />
    <p className="text-sm">{text}</p>
  </div>
);
