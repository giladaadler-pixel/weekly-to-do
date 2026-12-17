import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icons.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";

const INITIAL = "G";
const ZOOM_MS = 300;
const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
// A swipe down further than this closes the enlarged view (phones).
const SWIPE_CLOSE_PX = 90;

function reducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

// Element.animate where the browser has it (not in tests); resolves when the animation ends.
function play(el, frames, options) {
  if (!el || typeof el.animate !== "function") return Promise.resolve();
  return el.animate(frames, { fill: "forwards", ...options }).finished.catch(() => {});
}

// The photo, or the pastel circle with the initial when there's no photo.
function Avatar({ photo, className }) {
  return photo ? (
    <img className={`avatar ${className}`} src={photo} alt="" draggable="false" />
  ) : (
    <span className={`avatar avatar--empty ${className}`} aria-hidden="true">
      {INITIAL}
    </span>
  );
}

// The profile button in the top-right corner of every page (mirrors the settings gear), and
// the full-screen view it opens: the photo grows out of the button into a big circle, with
// a pencil on its edge and Change photo / Remove photo underneath. Closes with a tap outside
// the circle, Escape, or a swipe down, shrinking back into the button. Remove photo asks
// "Remove profile photo?" first.
// onPick(file) gets the picked image. onRemove() removes the photo.
export default function ProfileButton({ photo, onPick, onRemove }) {
  // "closed" | "open" | "closing"
  const [view, setView] = useState("closed");
  const [confirming, setConfirming] = useState(false);
  const button = useRef(null);
  const overlay = useRef(null);
  const big = useRef(null);
  const fileInput = useRef(null);
  const changeButton = useRef(null);
  const drag = useRef(null);
  const open = view !== "closed";
  const cancelRemove = useCallback(() => setConfirming(false), []);

  // Where the big circle must move and how much it must shrink to sit on the small button.
  function toButton() {
    const from = button.current?.getBoundingClientRect();
    const to = big.current?.getBoundingClientRect();
    if (!from || !to || !to.width) return "none";
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    return `translate(${dx}px, ${dy}px) scale(${from.width / to.width})`;
  }

  // Opening: the circle zooms out of the button while the backdrop fades in.
  useLayoutEffect(() => {
    if (view !== "open") return;
    if (reducedMotion()) {
      play(overlay.current, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    } else {
      play(big.current, [{ transform: toButton() }, { transform: "none" }], { duration: ZOOM_MS, easing: EASE });
      play(overlay.current, [{ opacity: 0 }, { opacity: 1 }], { duration: ZOOM_MS, easing: "ease-out" });
    }
    changeButton.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view === "open"]);

  // Escape closes (but not while "Remove profile photo?" is up: that Escape is its own).
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape" && !confirming) close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  // Closing: the circle shrinks back into the button, from wherever a swipe left it.
  async function close(fromTransform = "none") {
    if (view !== "open") return;
    setView("closing");
    if (reducedMotion()) {
      await play(overlay.current, [{ opacity: 1 }, { opacity: 0 }], { duration: 180 });
    } else {
      const fade = play(overlay.current, [{ opacity: overlay.current?.style.opacity || 1 }, { opacity: 0 }], {
        duration: ZOOM_MS,
        easing: "ease-in",
      });
      await Promise.all([
        play(big.current, [{ transform: fromTransform }, { transform: toButton() }], { duration: ZOOM_MS, easing: EASE }),
        fade,
      ]);
    }
    setView("closed");
    button.current?.focus({ preventScroll: true });
  }

  // A tap on the dimmed background (not the circle or the buttons) closes.
  function onBackdropClick(event) {
    if (event.target === event.currentTarget) close();
  }

  // Swipe down (touch): the circle follows the finger and the backdrop fades; far enough
  // and it closes, otherwise it springs back.
  function onTouchStart(event) {
    if (confirming || event.touches.length !== 1) return;
    drag.current = { y: event.touches[0].clientY, dy: 0 };
  }
  function onTouchMove(event) {
    if (!drag.current) return;
    const dy = Math.max(0, event.touches[0].clientY - drag.current.y);
    drag.current.dy = dy;
    if (big.current) big.current.style.transform = `translateY(${dy}px)`;
    if (overlay.current) overlay.current.style.opacity = String(Math.max(0.35, 1 - dy / 400));
  }
  function onTouchEnd() {
    const d = drag.current;
    drag.current = null;
    if (!d || d.dy === 0) return;
    const from = `translateY(${d.dy}px)`;
    if (big.current) big.current.style.transform = "";
    if (d.dy > SWIPE_CLOSE_PX) {
      close(from);
      return;
    }
    play(big.current, [{ transform: from }, { transform: "none" }], { duration: 200, easing: EASE });
    if (overlay.current) overlay.current.style.opacity = "";
  }

  function pickPhoto() {
    fileInput.current?.click();
  }

  function onFilePicked(event) {
    const [file] = event.target.files;
    if (file) onPick(file);
    // Let the same file be picked again later.
    event.target.value = "";
  }

  function confirmRemove() {
    setConfirming(false);
    onRemove();
    changeButton.current?.focus({ preventScroll: true });
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        className={`profile-button${open ? " is-hidden" : ""}`}
        aria-label="Profile photo"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setView("open")}
      >
        <Avatar photo={photo} className="profile-button-avatar" />
      </button>
      <input ref={fileInput} type="file" accept="image/*" hidden onChange={onFilePicked} data-testid="profile-file" />
      {open &&
        createPortal(
          <div
            ref={overlay}
            className="profile-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Profile photo"
            onClick={onBackdropClick}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
            onTouchCancel={onTouchEnd}
          >
            <div className="profile-stage" onClick={onBackdropClick}>
              <div ref={big} className="profile-big">
                <Avatar photo={photo} className="profile-big-avatar" />
                <button type="button" className="profile-edit" aria-label="Change photo" onClick={pickPhoto}>
                  <Icon name="pencil" size={20} />
                </button>
              </div>
            </div>
            <div className="profile-actions" onClick={onBackdropClick}>
              <button ref={changeButton} type="button" className="profile-action" onClick={pickPhoto}>
                <span className="profile-action-icon">
                  <Icon name="camera" size={22} />
                </span>
                <span className="profile-action-label">Change photo</span>
              </button>
              {photo && (
                <button type="button" className="profile-action" onClick={() => setConfirming(true)}>
                  <span className="profile-action-icon">
                    <Icon name="trash" size={22} />
                  </span>
                  <span className="profile-action-label">Remove photo</span>
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
      {confirming && (
        <ConfirmDialog
          title="Remove profile photo?"
          confirmLabel="Remove"
          danger
          onConfirm={confirmRemove}
          onCancel={cancelRemove}
        />
      )}
    </>
  );
}
