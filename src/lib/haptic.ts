/**
 * A short tap of the phone. Android uses the Vibration API. iPhone Safari has no
 * Vibration API, but since iOS 18 toggling a native switch gives a light tap,
 * so we use that. Anything else: silently nothing.
 */
export function haptic(pattern: number | number[] = 30) {
  if (typeof window === "undefined") return;
  try {
    if (typeof navigator.vibrate === "function" && navigator.vibrate(pattern)) return;
    const label = document.createElement("label");
    label.ariaHidden = "true";
    label.style.cssText = "position:fixed;width:0;height:0;overflow:hidden;opacity:0;pointer-events:none";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.tabIndex = -1;
    input.setAttribute("switch", "");
    label.appendChild(input);
    document.body.appendChild(label);
    label.click();
    label.remove();
  } catch {
    /* no haptics on this device */
  }
}
