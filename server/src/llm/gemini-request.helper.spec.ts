import { RATIOS } from "../constants/percentages";
import { buildGeminiGenerationConfig } from "./gemini-request.helper";

describe("buildGeminiGenerationConfig", () => {
  it("keeps an explicit temperature of 0 instead of the default", () => {
    const config = buildGeminiGenerationConfig({
      prompt: "Classify this email",
      temperature: 0,
    });

    expect(config.temperature).toBe(0);
  });

  it("defaults the temperature when the caller sets none", () => {
    const config = buildGeminiGenerationConfig({ prompt: "Write a reply" });

    expect(config.temperature).toBe(RATIOS.SEVENTY_PERCENT);
  });
});
