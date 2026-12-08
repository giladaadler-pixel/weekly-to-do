// Profile picture: kept in the saved state as state.profile.photo (a JPEG data URL), so it
// goes into Export backup and comes back with Import backup. Old saved data has no profile:
// withDefaults fills in { photo: null }.

export const PHOTO_SIZE = 512;
export const PHOTO_QUALITY = 0.85;

export function profilePhoto(state) {
  return state?.profile?.photo ?? null;
}

// A new state with this photo (null removes it). Other profile fields are kept.
export function withProfilePhoto(state, photo) {
  return { ...state, profile: { ...(state.profile ?? {}), photo: photo ?? null } };
}

// The square to cut from a width × height image: the largest centred one.
export function centerSquare(width, height) {
  const side = Math.min(width, height);
  return { x: (width - side) / 2, y: (height - side) / 2, side };
}

// Turns a picked image file into a small square JPEG data URL: centre-cropped, at most
// 512 × 512, quality 0.85. Rejects if the file isn't an image the browser can read.
export function photoFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const { x, y, side } = centerSquare(img.naturalWidth, img.naturalHeight);
        const out = Math.min(PHOTO_SIZE, side);
        const canvas = document.createElement("canvas");
        canvas.width = out;
        canvas.height = out;
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, x, y, side, side, 0, 0, out, out);
        resolve(canvas.toDataURL("image/jpeg", PHOTO_QUALITY));
      } catch (error) {
        reject(error);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Not an image"));
    };
    img.src = url;
  });
}
