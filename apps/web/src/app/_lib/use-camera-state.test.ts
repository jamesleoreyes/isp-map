import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ZOOM_LIMITS } from "./camera.ts";
import { cameraState, sameCamera } from "./use-camera-state.ts";

describe("cameraState", () => {
  it("knows the camera is at an end of the zoom only once it's there", () => {
    assert.equal(cameraState(ZOOM_LIMITS.min, 0, 0).atMin, true);
    assert.equal(cameraState(ZOOM_LIMITS.min + 0.01, 0, 0).atMin, false);
    assert.equal(cameraState(ZOOM_LIMITS.max, 0, 0).atMax, true);
    assert.equal(cameraState(ZOOM_LIMITS.max - 0.01, 0, 0).atMax, false);
  });

  it("turns and tilts to the degree", () => {
    const camera = cameraState(9, -12.4, 30.6);
    assert.equal(camera.bearing, -12);
    assert.equal(camera.pitch, 31);
  });
});

describe("sameCamera", () => {
  it("says a zoom between the ends changes nothing the toolbar shows", () => {
    assert.equal(
      sameCamera(cameraState(6, 0, 0), cameraState(11.37, 0, 0)),
      true,
    );
  });

  it("tells a turn of a degree, a tilt, or an end of the zoom apart", () => {
    const camera = cameraState(9, 0.2, 0);
    assert.equal(sameCamera(camera, cameraState(9, 1.2, 0)), false);
    assert.equal(sameCamera(camera, cameraState(9, 0, 1)), false);
    assert.equal(sameCamera(camera, cameraState(ZOOM_LIMITS.max, 0, 0)), false);
  });

  it("says no camera yet is never the same as one", () => {
    assert.equal(sameCamera(null, cameraState(9, 0, 0)), false);
  });
});
