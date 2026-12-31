import { expect, it } from "vitest";
import { inputOptions } from "./RecordInputPicker";

it("keeps a chosen input that is unplugged in the list, so another one can be chosen", () => {
  const devices = [{ id: "mic", label: "Built-in" }];
  const chosen = { deviceId: "usb", label: "Scarlett 2i2" };
  expect(inputOptions(devices, chosen)).toEqual([
    ...devices,
    { id: "usb", label: "Scarlett 2i2 (not connected)" },
  ]);
  expect(inputOptions(devices, { deviceId: "mic", label: "x" })).toEqual(
    devices,
  );
  expect(inputOptions(devices, { deviceId: "", label: "x" })).toEqual(devices);
});
