import { describe, expect, it } from "vitest";

import { crewMemberSchema } from "./crew-schema";
import {
  emptyCrewFormValues,
  toCrewFormValues,
  toCrewMemberInput,
} from "./crew-form-values";

describe("toCrewMemberInput", () => {
  it("turns a blank contact into null", () => {
    const input = toCrewMemberInput({ ...emptyCrewFormValues, contact: "   " });
    expect(input.contact).toBeNull();
  });

  it("keeps a filled contact", () => {
    const input = toCrewMemberInput({ ...emptyCrewFormValues, contact: "jade@example.com" });
    expect(input.contact).toBe("jade@example.com");
  });

  it("leaves an unchosen group as an empty string, which the schema rejects", () => {
    const input = toCrewMemberInput({
      ...emptyCrewFormValues,
      name: "Jade Ferreira",
      role: "Dancer",
    });
    const result = crewMemberSchema.safeParse(input);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("Choose cast, band or tech");
  });
});

describe("toCrewFormValues", () => {
  it("turns a null contact into an empty string", () => {
    const values = toCrewFormValues({
      name: "Jade Ferreira",
      crew_group: "cast",
      role: "Dancer",
      contact: null,
    });
    expect(values.contact).toBe("");
  });
});