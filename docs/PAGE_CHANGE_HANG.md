# A page change that never happens

A click on a product sometimes did nothing, and the old address `/app/ads/campaigns` sometimes never moved on to `/app/ads`. A second click, or anything else that updated the screen, made it go through.

## Cause
Next.js 15 carries its own copy of React (`19.2.0-canary-0bdb9206-20250818`, the same in 15.5.28 and 15.5.31). A page change is drawn in the background and waits for its data. When the data turns out to be there while React is in the middle of drawing, `pingSuspendedRoot` gets the signal and drops it:

    ? 0 === (executionContext & 2) && prepareFreshStack(root, 0)

React then marks the work as waiting, and nothing starts it again. React later changed the line to keep the signal in that case (`workInProgressRootPingedLanes |= pingedLanes`). The copy in Next.js 16.5.3 has it.

It is not caused by a stylesheet, by our own address changes, or by the server: its answer arrives with status 200.

## Proof
Production build, mocked API, 6 browsers at a time. In every stuck run the root had waiting work and no signal, and a counter on the dropped branch showed a drop for exactly that work (7 of 7).

| Test | Before | After |
| --- | --- | --- |
| Open a product from the list | 15 of 600 stuck | 0 of 1,200 stuck |
| Open `/app/ads/campaigns?days=7` | 12 of 300 stuck | 0 of 400 stuck |

## Fix
`scripts/fix-react-lost-signal.mjs` makes React's own later change in the installed copy. It runs before every `npm run build` (`prebuild`), so CI, the container and local releases all get it. If the line is not found, the build stops: then look at the new React and update or remove the script. `next dev` gets it only after a build has run once.

Remove the script, this file and its test with the move to Next.js 16.
