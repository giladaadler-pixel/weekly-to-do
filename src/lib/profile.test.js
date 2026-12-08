import { describe, it, expect } from "vitest";
import { profilePhoto, withProfilePhoto, centerSquare } from "./profile.js";
import { DEFAULT_STATE, STORAGE_KEY, loadState, trySaveState } from "./storage.js";
import { exportBackup, parseBackup } from "./backup.js";

const PHOTO = "data:image/jpeg;base64,AAAA";

describe("profile photo", () => {
  it("is null by default and for old saved data without a profile", () => {
    expect(profilePhoto(DEFAULT_STATE)).toBe(null);
    const old = { getItem: () => JSON.stringify({ tasks: [{ id: "1" }] }) };
    const loaded = loadState(old);
    expect(profilePhoto(loaded)).toBe(null);
    expect(loaded.tasks).toEqual([{ id: "1" }]);
  });

  it("sets and removes the photo without touching anything else", () => {
    const s = { ...DEFAULT_STATE, tasks: [{ id: "t" }] };
    const withPhoto = withProfilePhoto(s, PHOTO);
    expect(profilePhoto(withPhoto)).toBe(PHOTO);
    expect(withPhoto.tasks).toBe(s.tasks);
    expect(profilePhoto(withProfilePhoto(withPhoto, null))).toBe(null);
  });

  it("goes out with Export backup and comes back with Import backup", () => {
    const s = withProfilePhoto(DEFAULT_STATE, PHOTO);
    expect(profilePhoto(parseBackup(exportBackup(s)))).toBe(PHOTO);
  });

  it("an old backup without a profile still imports", () => {
    expect(profilePhoto(parseBackup(JSON.stringify({ tasks: [] })))).toBe(null);
  });

  it("crops the largest centred square", () => {
    expect(centerSquare(1000, 600)).toEqual({ x: 200, y: 0, side: 600 });
    expect(centerSquare(400, 900)).toEqual({ x: 0, y: 250, side: 400 });
  });
});

describe("trySaveState", () => {
  it("says whether it saved", () => {
    const data = {};
    expect(trySaveState(DEFAULT_STATE, { setItem: (k, v) => (data[k] = v) })).toBe(true);
    expect(JSON.parse(data[STORAGE_KEY]).profile).toEqual({ photo: null });
    expect(
      trySaveState(DEFAULT_STATE, {
        setItem() {
          throw new Error("full");
        },
      })
    ).toBe(false);
  });
});
