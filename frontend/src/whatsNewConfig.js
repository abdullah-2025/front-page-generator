export const WHATS_NEW_ANNOUNCEMENT = {
  version: 'v1',
  sessionStorageKey: 'whats_new_presented_this_session',
  heading: "What's New?",
  subtitle: "We've added some exciting new features to make your experience even better!",
  features: [
    {
      id: 'project',
      icon: 'project',
      title: 'Project Cover Page Generator',
      description: 'Create properly formatted project cover pages with support for multiple members.',
    },
    {
      id: 'task',
      icon: 'task',
      title: 'Lab Task Cover Page Generator',
      description: 'Generate professional, university-formatted lab task cover pages in seconds.',
    },
    {
      id: 'feedback',
      icon: 'feedback',
      title: 'Feedback System',
      description: 'Share suggestions, report issues, and help us make the platform better.',
    },
  ],
};

export const WHATS_NEW_DELAY_MS = 1200;

let inMemoryPresentationMarker = false;

export function hasPresentedWhatsNew(announcement = WHATS_NEW_ANNOUNCEMENT) {
  try {
    inMemoryPresentationMarker = sessionStorage.getItem(
      announcement.sessionStorageKey
    ) !== null;
    return inMemoryPresentationMarker;
  } catch {
    return inMemoryPresentationMarker;
  }
}

export function markWhatsNewPresented(announcement = WHATS_NEW_ANNOUNCEMENT) {
  inMemoryPresentationMarker = true;

  try {
    sessionStorage.setItem(announcement.sessionStorageKey, announcement.version);
  } catch {
    // The in-memory marker still prevents repeat presentation during this app load.
  }
}
