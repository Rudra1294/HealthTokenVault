const isBrowserNotificationSupported = () => (
  typeof window !== 'undefined' && 'Notification' in window
);

const getNotificationPermission = () => (
  isBrowserNotificationSupported() ? window.Notification.permission : 'unsupported'
);

const requestNotificationPermission = async () => {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  return window.Notification.requestPermission();
};

const showBrowserNotification = (title, body) => {
  if (!isBrowserNotificationSupported() || window.Notification.permission !== 'granted') return null;
  return new window.Notification(title, { body });
};

export {
  isBrowserNotificationSupported,
  getNotificationPermission,
  requestNotificationPermission,
  showBrowserNotification,
};
