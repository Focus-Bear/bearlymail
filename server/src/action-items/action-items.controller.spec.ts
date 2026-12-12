import { ACTION_ITEM_SOURCES } from "../constants/domain-types";
import { ActionItemsController } from "./action-items.controller";
import { ActionItemsService } from "./action-items.service";

describe("ActionItemsController.update", () => {
  const req = { user: { userId: "user-1" } };
  let service: jest.Mocked<Pick<ActionItemsService, "update">>;
  let controller: ActionItemsController;

  beforeEach(() => {
    service = { update: jest.fn().mockResolvedValue(null) };
    controller = new ActionItemsController(
      service as unknown as ActionItemsService,
    );
  });

  it("saves an edited title as the user's own wording", async () => {
    await controller.update(req, "action-1", {
      description: "Reply to Sam about the contract",
    });

    expect(service.update).toHaveBeenCalledWith("user-1", "action-1", {
      description: "Reply to Sam about the contract",
      source: ACTION_ITEM_SOURCES.USER,
    });
  });

  it("leaves the source alone when only completion changes", async () => {
    await controller.update(req, "action-1", { isCompleted: true });

    expect(service.update).toHaveBeenCalledWith("user-1", "action-1", {
      isCompleted: true,
    });
  });

  it("scopes the update to the signed-in user", async () => {
    await controller.update({ user: { userId: "user-2" } }, "action-1", {
      description: "Someone else's item",
    });

    expect(service.update.mock.calls[0][0]).toBe("user-2");
  });
});
