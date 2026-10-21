# What's New announcement

Announcement copy and its session marker live in `whatsNewConfig.js`. The modal
is scheduled when the main screen first mounts and is marked as presented as
soon as it opens. Dismissing it, refreshing, or navigating away and back cannot
open it again during the same browser session.

The marker uses `sessionStorage`, so closing the tab/window session and starting
a new one makes the announcement eligible again. Browsers may preserve session
storage when restoring a tab after a crash or when using a “continue where you
left off” feature; that restored tab is intentionally treated as the same
session. A new tab has its own session-storage context (though browsers may copy
initial values from an opener).

If session storage is unavailable, an in-memory fallback prevents repeat opens
while the current app instance remains loaded. It cannot persist across a full
page refresh because no browser storage is available. No account or personal
data is used for this behavior.
