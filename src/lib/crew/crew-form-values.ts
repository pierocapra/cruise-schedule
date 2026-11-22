// Everything an <input> holds is a string, so form state is all strings;
// toCrewMemberInput converts it to what crewMemberSchema and the actions expect.
export type CrewFormValues = {
  name: string;
  crew_group: string; // "" until a group is chosen
  role: string;
  contact: string;
};

export type CrewMemberFormInput = {
  name: string;
  crew_group: string;
  role: string;
  contact: string | null;
};

export const emptyCrewFormValues: CrewFormValues = {
  name: "",
  crew_group: "",
  role: "",
  contact: "",
};

export function toCrewFormValues(member: {
  name: string;
  crew_group: string;
  role: string;
  contact: string | null;
}): CrewFormValues {
  return {
    name: member.name,
    crew_group: member.crew_group,
    role: member.role,
    contact: member.contact ?? "",
  };
}

export function toCrewMemberInput(values: CrewFormValues): CrewMemberFormInput {
  return {
    name: values.name,
    crew_group: values.crew_group,
    role: values.role,
    // An empty input is "", but the schema wants null for "no contact".
    contact: values.contact.trim() === "" ? null : values.contact,
  };
}