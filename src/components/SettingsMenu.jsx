import { useEffect, useRef, useState } from "react";
import Icon from "./Icons.jsx";

// The settings button in the top-left corner (every page) and the floating card it opens:
// Daily reminder (with its time), Home-screen widget, App badge, Export and Import backup.
// The card closes with ✕, a tap outside it, or Escape; opening a setting's popup (reminder,
// widget) or exporting/importing closes it too. App badge stays open so the switch shows
// the result.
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

  useEffect(() => {
    if (!open) return undefined;
    closeButton.current?.focus();
    const onKey = (event) => event.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  function close() {
    setOpen(false);
    setBlockedNote(false);
    button.current?.focus();
  }

  // A setting that opens something else (a popup, a download, the file picker) closes the card.
  function pick(run) {
    run();
    close();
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
        onClick={() => (open ? close() : setOpen(true))}
      >
        <Icon name="settings" size={18} />
      </button>
      <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={onFilePicked} />
      {open && (
        <>
          <div className="settings-backdrop" onClick={close} />
          <section className="settings-card" role="dialog" aria-label="Settings">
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
                  <span className={`switch${badgeOn ? " on" : ""}`} aria-hidden="true">
                    <span className="switch-knob" />
                  </span>
                </button>
              )}
              {badgePermission === "denied" && blockedNote && (
                <p className="settings-note" role="status">
                  Notifications are blocked. Turn them on in Settings → Notifications → To-Do.
                </p>
              )}
            </div>

            <div className="settings-group">
              <button type="button" className="settings-row" onClick={() => pick(onExport)}>
                <Icon name="export" size={20} />
                <span className="settings-row-label">Export backup</span>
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
