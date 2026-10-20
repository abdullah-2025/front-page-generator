# Success confetti

`DownloadSuccessModal` owns the canvas and controller. Opening the existing modal
after a successful download automatically calls `fireMega()` to launch upward
from both bottom corners. The main-screen preview button uses the same path. Do not also fire it
from the download handler, or the celebration will run twice.

For another caller:

```js
import ConfettiEngine from './ConfettiEngine';

const engine = new ConfettiEngine(canvas);
engine.fireMega(); // two upward cannons inside the canvas
engine.stop(); // cancel rendering and clear the canvas
engine.destroy(); // required when the owner unmounts
```

Default desktop burst: twelve pulses of 5 particles per side, spaced 90ms apart
(120 particles total). Each pulse uses separated launch lanes across the lower
left and right sides. Varied heights and fan angles spread the shapes across the
card instead of squeezing them into two dense streams. Each particle has an
independent launch delay, starting height, and velocity so pulses do not form
visible rows. A smooth fade at each particle's own landing height avoids a
shared disappearance line.
There is no center burst or top shower. Both bottom cannons launch particles in
arcs sized to the card: they rise, slow down, then fall under gravity and fade
near the bottom. Horizontal travel is limited to keep the return visible.
Screens up to 480px use 60% of these counts; devices reporting at most four
logical cores or 4GB memory use 44%. Pixel density follows devicePixelRatio,
capped at 2 (1.5 on limited devices) to bound canvas memory and drawing cost.
The optional `{ particleScale: 1, maxDpr: 2 }` constructor settings override these
budgets. No animation dependencies or network requests are used.

Physics are normalized to 60Hz and subdivided for slower frames. The fast ascent
is preserved; downward gravity is 30% of ascent gravity and falling speed is
capped at 1.8–3.1 CSS pixels per frame. The complete effect is capped at two
seconds. Remaining particles ease out over the final 350ms, then the controller
clears the canvas, cancels pending pulses, and stops the RAF loop. The RAF loop
also stops early when empty;
closing the dialog, hiding the page, or enabling reduced motion cancels the burst.
Resizing the card updates the backing buffer. The canvas lives inside the card,
is clipped to its rounded edges, and cannot intercept clicks. Launch positions
and particle boundaries use the card's dimensions, never the whole screen.
