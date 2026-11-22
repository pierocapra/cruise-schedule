import { describe, expect, it } from "vitest";

import {
  MAX_CREW_CONTACT_CHARS,
  MAX_CREW_NAME_CHARS,
  crewMemberSchema,
  normalizeCrewMember,
} from "./crew-schema";

const valid = {
  name: "Jade Ferreira",
  crew_group: "cast",
  role: "Dancer",
  contact: null,
};

describe("crewMemberSchema", () => {
  it("accepts a valid crew member", () => {
    expect(crewMemberSchema.safeParse(valid).success).toBe(true);
  });

  it("trims the name", () => {
    const result = crewMemberSchema.safeParse({ ...valid, name: "  Jade Ferreira  " });
    expect(result.success && result.data.name).toBe("Jade Ferreira");
  });

  it("rejects a blank name", () => {
    const result = crewMemberSchema.safeParse({ ...valid, name: "   " });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("Name is required");
  });

  it("rejects a name over the limit", () => {
    const result = crewMemberSchema.safeParse({
      ...valid,
      name: "a".repeat(MAX_CREW_NAME_CHARS + 1),
    });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown group", () => {
    const result = crewMemberSchema.safeParse({ ...valid, crew_group: "dancers" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("Choose cast, band or tech");
  });

  it("rejects a blank role", () => {
    const result = crewMemberSchema.safeParse({ ...valid, role: " " });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("Role is required");
  });

  it("rejects a contact over the limit", () => {
    const result = crewMemberSchema.safeParse({
      ...valid,
      contact: "a".repeat(MAX_CREW_CONTACT_CHARS + 1),
    });
    expect(result.success).toBe(false);
  });

  it("accepts a null contact", () => {
    expect(crewMemberSchema.safeParse({ ...valid, contact: null }).success).toBe(true);
  });
});

describe("normalizeCrewMember", () => {
  it("collapses inner whitespace in name and role", () => {
    const member = crewMemberSchema.parse({
      ...valid,
      name: "Jade    Ferreira",
      role: "Lead \t dancer",
    });
    const normalized = normalizeCrewMember(member);
    expect(normalized.name).toBe("Jade Ferreira");
    expect(normalized.role).toBe("Lead dancer");
  });

  it("turns a blank contact into null", () => {
    const member = crewMemberSchema.parse({ ...valid, contact: "   " });
    expect(normalizeCrewMember(member).contact).toBeNull();
  });
});