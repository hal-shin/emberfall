import posthog from 'posthog-js/dist/module.no-external'

if (location.hostname === DEMO_HOST && !navigator.globalPrivacyControl && window === window.top) {
  const project = location.hostname.split('.')[0]
  // Public ingestion token. No account credentials or persistent browser identifiers.
  posthog.init('phc_nqMicuGLzG3Tj27V6yJq7XC3aQ6e9jU7k7jNXbtvyQFY', {
    api_host: 'https://us.i.posthog.com',
    defaults: '2026-08-30',
    cookieless_mode: 'always',
    person_profiles: 'never',
    respect_dnt: true,
    capture_pageview: 'history_change',
    capture_pageleave: true,
    autocapture: false,
    capture_dead_clicks: false,
    capture_exceptions: false,
    capture_heatmaps: false,
    capture_performance: false,
    disable_session_recording: true,
    disable_surveys: true,
    advanced_disable_flags: true,
    before_send(event) {
      if (!event?.properties) return event
      event.properties.project = project
      for (const key of ['$current_url', '$referrer', '$session_entry_url', '$session_entry_referrer']) {
        const value = event.properties[key]
        if (typeof value === 'string') event.properties[key] = value.replace(/[?#].*$/, '')
      }
      return event
    },
  })

  // Count one deliberate interaction per document without collecting text or form values.
  function engage(event) {
    if (!event.isTrusted) return
    document.removeEventListener('click', engage, true)
    posthog.capture('demo_engaged', {
      control: event.target.closest?.('a[href]') ? 'link' : 'other',
    }, { send_instantly: true, transport: 'sendBeacon' })
  }
  document.addEventListener('click', engage, true)
}
