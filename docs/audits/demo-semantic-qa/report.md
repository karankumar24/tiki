# Demo Desktop Semantic QA

Date: 2026-05-20

Scope: `/demo` on desktop/MacBook-style viewport only. Mobile was intentionally excluded per request.

Viewport checked: 1280 x 720.

## Result

Initial desktop review found two issues. Both were fixed and re-verified:

- The counterattack scene had left/right runner labels reversed for a team attacking left-to-right.
- The switch scene could crop at a MacBook-style 16:10 viewport because `/demo` used the shared object-cover overlay aspect behavior while the synthetic pitch stretched to the viewport.

After the fixes, the demo reads as a coherent football/tactical co-watcher experience: the moment titles, spoken-style script text, pitch overlays, labels, and control layout agree with each other. The UI is readable, controls do not overlap, and the tactical overlays remain anchored to the pitch in desktop/MacBook viewports.

## Screenshots

- `docs/audits/demo-semantic-qa/screenshots/demo-01.png`
- `docs/audits/demo-semantic-qa/screenshots/demo-02-paused.png`
- `docs/audits/demo-semantic-qa/screenshots/demo-03.png`
- `docs/audits/demo-semantic-qa/screenshots/demo-04.png`
- `docs/audits/demo-semantic-qa/screenshots/demo-05.png`
- `docs/audits/demo-semantic-qa/screenshots/demo-06.png`
- `docs/audits/demo-semantic-qa/screenshots/demo-fixed-counter.png`
- `docs/audits/demo-semantic-qa/screenshots/demo-fixed-switch-aspect.png`

## Scene Notes

### Back-pass starts the press

This scene is semantically strong. The press arrows converge toward the ball/keeper area, and labels such as `shadow`, `press`, and `block lane` match the explanation about a backward pass triggering the press.

### He turns between the lines

This scene is also semantically strong. The highlighted half-space pocket and `next pass` arrow line up with the explanation about receiving between midfield and defense.

### Overload One Side, Switch Out

This scene now avoids ambiguous left/right language. The overlay communicates ball-side overload, a diagonal switch, and the free far-side channel without implying a team-left/team-right orientation that the synthetic camera does not fully establish.

### Three runners against two

This scene now labels the upper lane as the attacker's left run and the lower lane as the attacker's right run, which is correct for a team attacking left-to-right. The three attacking lanes are clear, but the "against two" part is inferred rather than directly shown because the two defenders are not explicitly marked. Not a blocker.

### Pivot drops into the back line

This scene is understandable, with the back-three possession zone and `6 drops in` label matching the script. It could be clearer if the pivot's movement were represented by a short drop arrow or distinct player marker, but the current version is not misleading.

## Browser/Runtime

No application errors were observed in the browser console during the desktop pass. Console output was limited to development-only messages such as React DevTools/HMR/Vercel toolbar notices.

## Brutal-Honest Verdict

Desktop `/demo` now looks logically and semantically right enough to ship as a polished demo screen. The remaining improvements I would consider are clarity upgrades, not correctness fixes: explicitly mark the two defenders in "Three runners against two" and show the pivot's drop as movement rather than only a label.
