import "reflect-metadata";

import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";

import { CATEGORY_RULE_COMPOSITE } from "../../constants/category-rule-composite.constants";
import { PatchCategoryRuleDto } from "./patch-category-rule.dto";

const STRUCTURAL_SPEC = {
  senderMatchesAny: ["notifications@github.com"],
  bodyNotContainsAny: ["merged"],
  notificationSubtypeAny: ["github:pr:comment:human", "github:pr:push:human"],
};

/** The property paths class-validator rejects, e.g. `compositeSpec.subjectContainsAny`. */
async function invalidFields(compositeSpec: object): Promise<string[]> {
  const dto = plainToInstance(PatchCategoryRuleDto, { compositeSpec });
  const errors = await validate(dto);
  return errors.flatMap((error) =>
    (error.children ?? []).map(
      (child) => `${error.property}.${child.property}`,
    ),
  );
}

describe("PatchCategoryRuleDto (REST PATCH /category-rules/:id)", () => {
  it("accepts the stored empty subject/body lists of a structural rule", async () => {
    expect(
      await invalidFields({
        ...STRUCTURAL_SPEC,
        subjectContainsAny: [],
        bodyContainsAny: [],
      }),
    ).toEqual([]);
  });

  it("accepts null or absent subject/body lists as removing the condition", async () => {
    expect(
      await invalidFields({
        ...STRUCTURAL_SPEC,
        subjectContainsAny: null,
        bodyContainsAny: null,
      }),
    ).toEqual([]);
    expect(await invalidFields(STRUCTURAL_SPEC)).toEqual([]);
  });

  it("still rejects a non-empty but invalid phrase list", async () => {
    const tooLong = "x".repeat(
      CATEGORY_RULE_COMPOSITE.MAX_SUBJECT_CONTAINS_LENGTH + 1,
    );
    expect(
      await invalidFields({
        ...STRUCTURAL_SPEC,
        subjectContainsAny: [tooLong],
        bodyContainsAny: [42],
      }),
    ).toEqual([
      "compositeSpec.subjectContainsAny",
      "compositeSpec.bodyContainsAny",
    ]);
  });

  it("still requires at least one sender", async () => {
    expect(
      await invalidFields({ ...STRUCTURAL_SPEC, senderMatchesAny: [] }),
    ).toEqual(["compositeSpec.senderMatchesAny"]);
  });
});
