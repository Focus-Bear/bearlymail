import type { CategoryKeyAssignmentService } from "../category-keys/category-key-assignment.service";
import { DismissedQa } from "../database/entities/dismissed-qa.entity";
import {
  ContextKey,
  Source,
  UserContext,
} from "../database/entities/user-context.entity";
import { mockPartial } from "../test/helpers/mock-utils";
import { PITCH_FIXTURE_FAQ } from "../test/helpers/podcast-pitch.fixtures";
import { ContextCrudService } from "./context-crud.service";
import type { ContextPiiRedactionService } from "./context-pii-redaction.service";

const USER_ID = "user-1";
const CONTEXT_ID = "qa-1";

describe("ContextCrudService.rejectQA", () => {
  const contextRepository = { findOne: jest.fn(), delete: jest.fn() };
  const dismissedQaRepository = {
    create: jest.fn((value: Partial<DismissedQa>) => value),
    save: jest.fn((value: Partial<DismissedQa>) => Promise.resolve(value)),
  };
  const service = new ContextCrudService(
    contextRepository as never,
    dismissedQaRepository as never,
    {} as ContextPiiRedactionService,
    {} as CategoryKeyAssignmentService,
  );

  beforeEach(() => jest.clearAllMocks());

  it("remembers the dismissed question so learning never suggests it again", async () => {
    contextRepository.findOne.mockResolvedValue(
      mockPartial<UserContext>({
        contextId: CONTEXT_ID,
        userId: USER_ID,
        contextKey: ContextKey.Q_AND_A,
        contextValue: `Q: ${PITCH_FIXTURE_FAQ.question} | A: ${PITCH_FIXTURE_FAQ.answer}`,
        source: Source.UNAPPROVED,
      }),
    );

    await expect(service.rejectQA(CONTEXT_ID, USER_ID)).resolves.toBe(true);

    expect(dismissedQaRepository.save).toHaveBeenCalledWith({
      userId: USER_ID,
      question: PITCH_FIXTURE_FAQ.question,
    });
    expect(contextRepository.delete).toHaveBeenCalledWith({
      contextId: CONTEXT_ID,
      userId: USER_ID,
    });
  });

  it("does nothing for an approved or missing Q&A", async () => {
    contextRepository.findOne.mockResolvedValue(null);

    await expect(service.rejectQA(CONTEXT_ID, USER_ID)).resolves.toBe(false);

    expect(dismissedQaRepository.save).not.toHaveBeenCalled();
    expect(contextRepository.delete).not.toHaveBeenCalled();
  });
});
