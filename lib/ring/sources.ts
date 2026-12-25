/** A page or file that a rule was read from. */
export interface Source {
  title: string
  publisher: string
  url: string
}

/** A source with the exact words the rule rests on. The words are quoted data, so they stay in English here. */
export interface Citation extends Source {
  quote: string
}

/** The Android version the operating-system model describes, and the day every page was read. */
export const MODEL = { android: 17, apiLevel: 37, checkedOn: '2026-12-25' } as const

const PLATFORM = 'https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android17-release/'

/** Every page the library's rules and constants come from. The essay's own source list lives in its meta.ts. */
export const SOURCES = {
  pager: {
    title: 'Pager, source code at commit 47d6f34',
    publisher: 'Aftab Alam',
    url: 'https://github.com/Aftab48/Pager/tree/47d6f341346f406304a558d6bee39b742c254c71',
  },
  pushPriority: {
    title: 'Set and manage Android message priority',
    publisher: 'Firebase, Google',
    url: 'https://firebase.google.com/docs/cloud-messaging/android-message-priority',
  },
  pushLifetime: {
    title: 'Set the lifespan of a message',
    publisher: 'Firebase, Google',
    url: 'https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan',
  },
  pushHandler: {
    title: 'FirebaseMessagingService',
    publisher: 'Firebase, Google',
    url: 'https://firebase.google.com/docs/reference/android/com/google/firebase/messaging/FirebaseMessagingService',
  },
  doze: {
    title: 'Optimize for Doze and App Standby',
    publisher: 'Android Developers',
    url: 'https://developer.android.com/training/monitoring-device-state/doze-standby',
  },
  dozePlatform: {
    title: 'Platform power management with Doze',
    publisher: 'Android Open Source Project',
    url: 'https://source.android.com/docs/core/power/platform_mgmt',
  },
  dozeDefaults: {
    title: 'Doze default values, Android 17 source',
    publisher: 'Android Open Source Project',
    url: `${PLATFORM}core/res/res/values/config_device_idle.xml`,
  },
  powerLimits: {
    title: 'Power management resource limits',
    publisher: 'Android Developers',
    url: 'https://developer.android.com/topic/performance/power/power-details',
  },
  fullScreenLimits: {
    title: 'Full-screen intent limits',
    publisher: 'Android Open Source Project',
    url: 'https://source.android.com/docs/core/permissions/fsi-limits',
  },
  notificationBuilder: {
    title: 'Notification.Builder',
    publisher: 'Android Developers',
    url: 'https://developer.android.com/reference/android/app/Notification.Builder#setFullScreenIntent(android.app.PendingIntent,%20boolean)',
  },
  notificationManager: {
    title: 'NotificationManager',
    publisher: 'Android Developers',
    url: 'https://developer.android.com/reference/android/app/NotificationManager',
  },
  aboutNotifications: {
    title: 'About notifications',
    publisher: 'Android Developers',
    url: 'https://developer.android.com/develop/ui/compose/notifications',
  },
  dndDefaults: {
    title: 'ZenModeConfig.java, Android 17 source',
    publisher: 'Android Open Source Project',
    url: `${PLATFORM}core/java/android/service/notification/ZenModeConfig.java`,
  },
  ringerModes: {
    title: 'AudioManager',
    publisher: 'Android Developers',
    url: 'https://developer.android.com/reference/android/media/AudioManager#RINGER_MODE_SILENT',
  },
  services: {
    title: 'Services overview',
    publisher: 'Android Developers',
    url: 'https://developer.android.com/develop/background-work/services',
  },
  backgroundStarts: {
    title: 'Restrictions on starting a foreground service from the background',
    publisher: 'Android Developers',
    url: 'https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start',
  },
  batterySaver: {
    title: 'Power management',
    publisher: 'Android Developers',
    url: 'https://developer.android.com/about/versions/pie/power',
  },
  restrictedApps: {
    title: 'ActivityManager',
    publisher: 'Android Developers',
    url: 'https://developer.android.com/reference/android/app/ActivityManager#isBackgroundRestricted()',
  },
  stoppedApps: {
    title: 'Behavior changes: all apps (Android 15)',
    publisher: 'Android Developers',
    url: 'https://developer.android.com/about/versions/15/behavior-changes-all',
  },
} as const satisfies Record<string, Source>

export type SourceId = keyof typeof SOURCES

/** One of the sources above together with the words a rule rests on. */
export const cite = (id: SourceId, quote: string): Citation => ({ ...SOURCES[id], quote })
