package io.github.wingedpanther.cleanmytv.home

/** Fire TV can display its Settings grid inside HomeActivity_vNext, with the same window title. */
internal object LauncherRedirect {
    const val AMAZON = "com.amazon.tv.launcher"
    val SETTINGS_IDS = listOf("settings_card_view", "settings_nc_card_view").map { "$AMAZON:id/$it" }

    // Settings can open or close between retries. Check the current window when each callback runs.
    fun scheduleRetries(postDelayed: (Runnable, Long) -> Unit, mayRedirect: () -> Boolean, bringHome: () -> Unit) {
        for (delay in longArrayOf(300, 1200, 5300)) {
            postDelayed(Runnable { if (mayRedirect()) bringHome() }, delay)
        }
    }

    /** Google TV's launcher, which also shows voice search results in its home screen. */
    const val GOOGLE_TV = "com.google.android.apps.tv.launcherx"
    /** Google's Assistant: it hands voice search results to Google TV's launcher, or opens the app asked for. */
    const val ASSISTANT = "com.google.android.katniss"

    /**
     * A stock home screen someone asked for: voice search results, which open in Google TV's home screen after
     * the Assistant or launcherx's own deep link. Sending those back to Home lost the results. A home window
     * within 5 s of either counts, and so do its repeats in the next 1.5 s while the results page settles. A
     * later one, Home pressed on the results page, goes back as usual.
     */
    class OnPurpose(private val windowMs: Long = 5_000, private val burstMs: Long = 1_500, private val assistantMs: Long = 30_000) {
        private var until = 0L
        private var assistantUntil = 0L
        fun opened(now: Long) { until = now + windowMs }

        /**
         * The Assistant's window. Gemini can take longer than 5 s to answer, and its results then came after the
         * window had closed and Home covered them (#225). So the next home window counts however long it took,
         * up to [assistantMs] after the Assistant's last window, unless another app came up first.
         */
        fun assistantUp(now: Long) { opened(now); assistantUntil = now + assistantMs }

        /** Another app's screen: whatever the Assistant was doing is over. */
        fun otherApp() { assistantUntil = 0L }

        fun isOn(now: Long): Boolean {
            if (now < assistantUntil) { assistantUntil = 0L; until = now + burstMs; return true }
            return (now < until).also { if (it) until = minOf(until, now + burstMs) }
        }
    }

    /**
     * Whether a window ends the wait to bring Home back: another app's screen. Panels, toasts and the volume bar
     * don't, and neither does Home's own screen: Google TV's launcher can restart its home screen just after
     * Home came up, with no window event, and the later retries catch that (Sony XR-55X90K).
     */
    fun cancels(activity: Boolean, ownHome: Boolean): Boolean = activity && !ownHome

    // A missing or different active window is not evidence that Amazon Home is still in front.
    fun mayReturn(target: String, activePackage: String?, settingsVisible: Boolean): Boolean =
        activePackage == target && !(target == AMAZON && settingsVisible)
}
