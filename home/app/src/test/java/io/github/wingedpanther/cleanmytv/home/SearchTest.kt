package io.github.wingedpanther.cleanmytv.home

import io.github.wingedpanther.cleanmytv.home.customization.SETTINGS_INDEX
import io.github.wingedpanther.cleanmytv.home.customization.components.Find
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/**
 * Search in the editor opens a section and puts the focus on the control named like the result. A result
 * whose name no control carries opens the section and leaves the focus at its top (S12).
 */
class SearchTest {
    private val code = File("src/main/java/io/github/wingedpanther/cleanmytv/home/customization").walk()
        .filter { it.extension == "kt" }.joinToString("\n") { it.readText() }

    /** The names search can land on: the controls that mark themselves findable, and the extra names given to them. */
    private val labels: Set<String> = run {
        val str = """tr\("((?:[^"\\]|\\.)*)""""
        val own = listOf(
            """(?:TvSwitch|TvSlider|TvRadioGroup|CollapsibleCard)\(\s*(?:title\s*=\s*)?$str""",
            """Tv(?:Primary|Secondary|Destructive)Button\(\s*(?:text\s*=\s*)?$str""",
        ).flatMap { p -> Regex(p).findAll(code).map { it.groupValues[1] } }
        // findable(...) and alsoFind = ...: every name in the expression, as in if (folders) tr("Folders") else tr("Rows").
        val given = Regex("""(?:findable\(|alsoFind\s*=)([^\n]*)""").findAll(code)
            .flatMap { m -> Regex(str).findAll(m.groupValues[1].substringBefore(" else Modifier")).map { it.groupValues[1] } }
        (own + given).toSet()
    }

    @Test fun `every search result has a control to land on`() {
        val lost = SETTINGS_INDEX.map { it.name }.filter { name -> labels.none { Find.matches(name, it) } }
        assertTrue("search results with no control: $lost", lost.isEmpty())
    }

    @Test fun `findable is never put on plain text, which can't take the focus`() {
        val onText = Regex("""Text\([^\n]*findable\(""").findAll(code).map { it.value.take(60) }.toList()
        assertTrue("findable on Text: $onText", onText.isEmpty())
    }
}
