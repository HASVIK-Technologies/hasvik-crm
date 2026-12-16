const SPECIAL: Record<string, string> = { SUPERADMIN: "Super Admin" };

/** A person's role as it reads on screen: "Super Admin", "Admin", "Manager", "Sales", "User". */
export function roleLabel(role?: string | null): string {
  const text = (role ?? "").trim();
  if (!text) return "User";
  const special = SPECIAL[text.toUpperCase().replace(/[\s_-]+/g, "")];
  if (special) return special;
  return text.replace(/[_-]+/g, " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}
