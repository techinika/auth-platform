export const SELF_SERVICE_ROLES = new Set(["reader", "undecided", "manager"]);

export function isAllowedSelfServiceRole(role: unknown): role is string {
  return typeof role === "string" && SELF_SERVICE_ROLES.has(role);
}
