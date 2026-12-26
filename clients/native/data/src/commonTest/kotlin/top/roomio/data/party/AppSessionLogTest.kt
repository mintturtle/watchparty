package top.roomio.data.party

import co.touchlab.kermit.Severity
import kotlin.test.Test
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class AppSessionLogTest {
    @Test fun voiceRecoveryTimingOmitsPeerIdentity() {
        AppSessionLog.log(Severity.Info, "voice.signaling_retry operation=7 retries=6 elapsedMs=30001 delayMs=30000 member=private-id", "Voice", null)
        val entry = AppSessionLog.snapshot().lineSequence().last()
        assertTrue(entry.contains("voice.signaling_retry"))
        assertTrue(entry.contains("\"operation\":7"))
        assertTrue(entry.contains("\"elapsedMs\":30001"))
        assertTrue(entry.contains("\"delayMs\":30000"))
        assertFalse(entry.contains("private-id"))
    }

    @Test fun onlyApprovedFieldsEnterTheSessionAndCrashHistory() {
        AppSessionLog.log(Severity.Warn, "private-chat /private-file.mkv", "private-tag", Exception("private-name"))
        repeat(14) { AppSessionLog.log(Severity.Info, "player.state state=2 positionMs=87654321", "Player", null) }
        val saved = AppSessionLog.snapshot()
        assertTrue(saved.contains("native.warning"))
        assertTrue(saved.contains("player.state"))
        assertTrue(AppSessionLog.crashTrail().size == 12)
        assertFalse(saved.contains("private-"))
        assertTrue(saved.contains("87654321"))
    }
    @Test fun seekTimingsSurvivePrivacyFiltering() {
        AppSessionLog.log(Severity.Info, "player.seek_frame seekId=91 elapsedMs=420 targetPositionMs=3000 url=private-media token=private-token", "Player", null)
        val entry = AppSessionLog.snapshot().lineSequence().last()
        assertTrue(entry.contains("\"seekId\":91"))
        assertTrue(entry.contains("\"elapsedMs\":420"))
        assertTrue(entry.contains("\"targetPositionMs\":3000"))
        assertFalse(entry.contains("private-"))
    }
}
