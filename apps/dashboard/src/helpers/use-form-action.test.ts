import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useFormAction } from "./use-form-action";

describe("useFormAction", () => {
  it("should call onSuccess with the data and keep no error", async () => {
    const onSuccess = vi.fn();
    const { result } = renderHook(() => useFormAction());

    act(() => {
      result.current.runAction(() => Promise.resolve({ ok: true, data: "id-1" }), onSuccess);
    });

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith("id-1");
    });
    expect(result.current.errorMessage).toBeNull();
    expect(result.current.isPending).toBe(false);
  });

  it("should keep the plain message and skip onSuccess when the action fails", async () => {
    const onSuccess = vi.fn();
    const { result } = renderHook(() => useFormAction());

    act(() => {
      result.current.runAction(
        () => Promise.resolve({ ok: false, error: { code: "network", message: "Offline." } }),
        onSuccess,
      );
    });

    await waitFor(() => {
      expect(result.current.errorMessage).toBe("Offline.");
    });
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
