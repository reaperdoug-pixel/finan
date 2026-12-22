import { describe, expect, it } from "vitest";
import { proximoIndice } from "./teclado";

describe("proximoIndice", () => {
  it("move com as setas e para nas pontas; Home/End vão aos extremos", () => {
    expect(proximoIndice(2, "ArrowLeft", 6)).toBe(1);
    expect(proximoIndice(0, "ArrowLeft", 6)).toBe(0);
    expect(proximoIndice(5, "ArrowRight", 6)).toBe(5);
    expect(proximoIndice(3, "Home", 6)).toBe(0);
    expect(proximoIndice(0, "End", 6)).toBe(5);
    expect(proximoIndice(0, "Enter", 6)).toBeNull();
    expect(proximoIndice(0, "ArrowRight", 0)).toBeNull();
  });
});
