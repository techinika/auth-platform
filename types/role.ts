import React from "react";

export interface Role {
  id: string;
  description: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  color: string;
  title: string;
}

export interface UpdateMessage {
    roleId: string;
    text: string;
    type: "info" | "warning" | "error" | "success";
}