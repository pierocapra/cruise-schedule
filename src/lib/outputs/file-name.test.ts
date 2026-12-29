import { describe, expect, it } from "vitest";

import { fileNamePart } from "./file-name";

describe("fileNamePart", () => {
  it("keeps plain letters and digits, with dashes between", () => {
    expect(fileNamePart("Jade Ferreira")).toBe("jade-ferreira");
    expect(fileNamePart("João Muñez")).toBe("joao-munez");
    expect(fileNamePart(' Sean "Mac" O\'Neil ')).toBe("sean-mac-o-neil");
  });

  it("falls back when nothing is left", () => {
    expect(fileNamePart("Анна")).toBe("crew");
  });
});