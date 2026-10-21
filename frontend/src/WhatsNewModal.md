# What's New announcement

Announcement copy and its versioned storage key live in `whatsNewConfig.js`. For a future release, update the content and use a new key and version so previously notified users can see the new announcement.

Returning visitors are detected through the anonymous browser-local marker already used by `sessionId.js`. A first visit creates that marker; a later visit can display the announcement. This cannot identify the same person across browsers or devices, and the announcement stays hidden when browser storage is blocked or has been cleared. No account or personal data is used.
