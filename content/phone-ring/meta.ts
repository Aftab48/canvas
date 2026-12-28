import type { EssayMeta } from '../types'

export const meta: EssayMeta = {
  slug: 'phone-ring',
  status: 'published',
  title: 'How a phone decides to ring',
  promise: 'What has to go right for a locked phone to ring',
  published: '2026-12-29',
  updated: '2026-12-29',
  factsChecked: '2026-12-29',
  // 1,650 words at 200 a minute, and 40 seconds for each of the six figures.
  readingMinutes: 12,
  signatureFigure: 1,
  sources: [
    {
      title: 'Pager, source code at commit 47d6f34',
      publisher: 'Aftab Alam',
      url: 'https://github.com/Aftab48/Pager/tree/47d6f341346f406304a558d6bee39b742c254c71',
    },
    {
      title: 'Set and manage Android message priority',
      publisher: 'Firebase, Google',
      url: 'https://firebase.google.com/docs/cloud-messaging/android-message-priority',
    },
    {
      title: 'Set the lifespan of a message',
      publisher: 'Firebase, Google',
      url: 'https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan',
    },
    {
      title: 'Optimize for Doze and App Standby',
      publisher: 'Android Developers',
      url: 'https://developer.android.com/training/monitoring-device-state/doze-standby',
    },
    {
      title: 'Power management resource limits',
      publisher: 'Android Developers',
      url: 'https://developer.android.com/topic/performance/power/power-details',
    },
    {
      title: 'Doze default values, Android 17 source',
      publisher: 'Android Open Source Project',
      url: 'https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android17-release/core/res/res/values/config_device_idle.xml',
    },
    {
      title: 'Full-screen intent limits',
      publisher: 'Android Open Source Project',
      url: 'https://source.android.com/docs/core/permissions/fsi-limits',
    },
    {
      title: 'Notification.Builder',
      publisher: 'Android Developers',
      url: 'https://developer.android.com/reference/android/app/Notification.Builder',
    },
    {
      title: 'Behavior changes: apps targeting Android 14',
      publisher: 'Android Developers',
      url: 'https://developer.android.com/about/versions/14/behavior-changes-14',
    },
    {
      title: 'Services overview',
      publisher: 'Android Developers',
      url: 'https://developer.android.com/develop/background-work/services',
    },
    {
      title: 'Restrictions on starting a foreground service from the background',
      publisher: 'Android Developers',
      url: 'https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start',
    },
    {
      title: 'Troubleshoot foreground services',
      publisher: 'Android Developers',
      url: 'https://developer.android.com/develop/background-work/services/fgs/troubleshooting',
    },
    {
      title: 'ActivityManagerConstants.java, Android 17 source',
      publisher: 'Android Open Source Project',
      url: 'https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android17-release/services/core/java/com/android/server/am/ActivityManagerConstants.java',
    },
    {
      title: 'About notifications',
      publisher: 'Android Developers',
      url: 'https://developer.android.com/develop/ui/compose/notifications',
    },
    {
      title: 'NotificationManager',
      publisher: 'Android Developers',
      url: 'https://developer.android.com/reference/android/app/NotificationManager',
    },
    {
      title: 'ZenModeConfig.java, Android 17 source',
      publisher: 'Android Open Source Project',
      url: 'https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android17-release/core/java/android/service/notification/ZenModeConfig.java',
    },
    {
      title: 'AudioManager',
      publisher: 'Android Developers',
      url: 'https://developer.android.com/reference/android/media/AudioManager',
    },
    {
      title: 'Power management',
      publisher: 'Android Developers',
      url: 'https://developer.android.com/about/versions/pie/power',
    },
    {
      title: 'Android 17 Compatibility Definition, section 3.5.1',
      publisher: 'Android Open Source Project',
      url: 'https://source.android.com/docs/compatibility/17/android-17-cdd',
    },
    {
      title: 'Background audio hardening',
      publisher: 'Android Developers',
      url: 'https://developer.android.com/about/versions/17/changes/bg-audio',
    },
  ],
}
