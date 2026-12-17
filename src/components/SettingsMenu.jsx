import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Icon from "./Icons.jsx";
import Switch from "./Switch.jsx";
import SuccessLabel, { useSuccess } from "./Success.jsx";
import { cssMs, cssValue, play, reducedMotion } from "../lib/motion.js";

// The settings button in the top-left corner (every page) and the floating card it opens:
// Daily reminder (with its time), Home-screen widget, App badge, Export and Import backup.
// The card closes with ✕, a tap outside it, or Escape; opening a setting's popup (reminder,
// widget) or exporting/importing closes it too. App badge stays open so the switch shows
// the result. Export backup shows "✓ Saved" for a moment, then the card closes.
// The card grows out of the gear (scale + fade from the gear's spot) and shrinks back into it.
// onImport(file) gets the picked file. badgePermission: "unsupported" | "default" | "granted" | "denied".
// onWidget is optional (no widget row without it).
export default function SettingsMenu({
  onExport,
  onImport,
  onReminder,
  onWidget,
  onEnableBadge,
  badgePermission,
  reminderTime,
}) {
  const [open, setOpen] = useState(false);
  // Shown after tapping App badge while notifications are blocked.
  const [blockedNote, setBlockedNote] = useState(false);
  const badgeOn = badgePermission === "granted";
  // Outside the card, so a file picked after the card closes still arrives.
  const fileInput = useRef(null);
  const button = useRef(null);
  const closeButton = useRef(null);
  const card = useRef(null);
  // True while the card shrinks back into the gear.
  const closing = useRef(false);
  const saved = useSuccess(900);
  const closeTimer = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    closeButton.current?.focus();
    const onKey = (event) => event.key === "Escape" && closeRef.current();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  // The gear's middle, as a transform-origin inside the card.
  function gearOrigin() {
    const g = button.current?.getBoundingClientRect();
    const c = card.current?.getBoundingClientRect();
    if (!g || !c) return "top left";
    return `${g.left + g.width / 2 - c.left}px ${g.top + g.height / 2 - c.top}px`;
  }

  // Opening: grow out of the gear (reduced motion: a quick fade).
  useLayoutEffect(() => {
    if (!open || !card.current) return;
    const el = card.current;
    if (reducedMotion()) {
      play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: cssMs("--motion-fast", 150) });
      return;
    }
    el.style.transformOrigin = gearOrigin();
    play(el, [{ opacity: 0, transform: "scale(0.25)" }, { opacity: 1, transform: "none" }], {
      duration: cssMs("--motion-base", 260),
      easing: cssValue("--ease-out", "cubic-bezier(0.2, 0.8, 0.2, 1)"),
    });
  }, [open]);

  function finishClose() {
    closing.current = false;
    setOpen(false);
    setBlockedNote(false);
  }

  // Closing: shrink back into the gear, then go away. Focus goes back to the gear at once.
  function close() {
    clearTimeout(closeTimer.current);
    if (closing.current) return;
    button.current?.focus();
    const el = card.current;
    if (!el || typeof el.animate !== "function") {
      finishClose();
      return;
    }
    closing.current = true;
    const frames = reducedMotion()
      ? [{ opacity: 1 }, { opacity: 0 }]
      : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(0.25)" }];
    if (!reducedMotion()) el.style.transformOrigin = gearOrigin();
    el.animate(frames, {
      duration: reducedMotion() ? cssMs("--motion-fast", 150) : cssMs("--motion-fast", 180),
      easing: cssValue("--ease-in", "cubic-bezier(0.4, 0, 1, 1)"),
      fill: "forwards",
    }).finished.then(finishClose, finishClose);
  }
  closeRef.current = close;

  // A setting that opens something else (a popup, the file picker) closes the card.
  function pick(run) {
    run();
    close();
  }

  // Export: download, show "✓ Saved" for a moment, then close.
  function onExportRow() {
    onExport();
    saved.flash();
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(close, 900);
  }

  // Asks for permission the first time; when blocked, explains how to unblock instead.
  // Already on: nothing to do.
  function onBadge() {
    if (badgePermission === "default") onEnableBadge();
    else if (badgePermission === "denied") setBlockedNote(true);
  }

  function onFilePicked(e) {
    const [file] = e.target.files;
    if (file) onImport(file);
    // Let the same file be picked again later.
    e.target.value = "";
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        className="settings-button"
        aria-label="Settings"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (!open) setOpen(true);
          else if (!closing.current) close();
        }}
      >
        <Icon name="settings" size={18} />
      </button>
      <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={onFilePicked} />
      {open && (
        <>
          <div className="settings-backdrop" onClick={close} />
          <section ref={card} className="settings-card" role="dialog" aria-label="Settings">
            <div className="settings-head">
              <h2 className="settings-title">Settings</h2>
              <button
                ref={closeButton}
                type="button"
                className="settings-close"
                aria-label="Close settings"
                onClick={close}
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="settings-group">
              <button type="button" className="settings-row" onClick={() => pick(onReminder)}>
                <Icon name="reminder" size={20} />
                <span className="settings-row-label">Daily reminder</span>
                {reminderTime && <span className="settings-time">{reminderTime}</span>}
              </button>
              {onWidget && (
                <button type="button" className="settings-row" onClick={() => pick(onWidget)}>
                  <Icon name="widget" size={20} />
                  <span className="settings-row-label">Home-screen widget</span>
                </button>
              )}
              {badgePermission !== "unsupported" && (
                <button type="button" className="settings-row" onClick={onBadge} aria-pressed={badgeOn}>
                  <Icon name="badge" size={20} />
                  <span className="settings-row-label">App badge</span>
                  <Switch on={badgeOn} />
                </button>
              )}
              {badgePermission === "denied" && blockedNote && (
                <p className="settings-note" role="status">
                  Notifications are blocked. Turn them on in Settings → Notifications → To-Do.
                </p>
              )}
            </div>

            <div className="settings-group">
              <button type="button" className="settings-row" onClick={onExportRow}>
                <Icon name="export" size={20} />
                <span className="settings-row-label">
                  <SuccessLabel shown={saved.shown} run={saved.run} label="Export backup" done="Saved" />
                </span>
              </button>
              <button type="button" className="settings-row" onClick={() => pick(() => fileInput.current.click())}>
                <Icon name="import" size={20} />
                <span className="settings-row-label">Import backup</span>
              </button>
            </div>
          </section>
        </>
      )}
    </>
  );
}
