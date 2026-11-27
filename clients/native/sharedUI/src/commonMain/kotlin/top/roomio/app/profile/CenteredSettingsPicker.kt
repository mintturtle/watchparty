package top.roomio.app.profile

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.launch
import org.jetbrains.compose.resources.stringResource
import top.roomio.app.components.WatchPartyIcons
import watchparty.sharedui.generated.resources.*
import kotlin.math.abs

@Composable
internal fun <T> CenteredSettingsPicker(
    title: String, options: List<T>, selected: T, onSelect: (T) -> Unit,
    label: @Composable (T) -> String, artwork: @Composable (T) -> Unit,
) {
    val pager = rememberPagerState(initialPage = options.indexOf(selected)) { options.size }
    val scope = rememberCoroutineScope()
    val select by rememberUpdatedState(onSelect)
    var showAll by rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(pager) {
        snapshotFlow { pager.settledPage }.drop(1).collect { select(options[it]) }
    }
    fun choose(index: Int) {
        if (index == pager.settledPage && !pager.isScrollInProgress) select(options[index])
        else scope.launch { pager.animateScrollToPage(index) }
    }
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text(title, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
            TextButton(onClick = { showAll = true }) { Text(stringResource(Res.string.picker_view_all)) }
        }
        BoxWithConstraints(Modifier.fillMaxWidth().clip(MaterialTheme.shapes.extraLarge)
            .background(MaterialTheme.colorScheme.surfaceContainerLow)) {
            HorizontalPager(state = pager, contentPadding = PaddingValues(horizontal = maxWidth * .28f),
                modifier = Modifier.selectableGroup().semantics { contentDescription = title }) { index ->
                val name = label(options[index])
                val centered = index == pager.currentPage
                Box(Modifier.fillMaxWidth().height(100.dp).selectable(centered, role = Role.RadioButton,
                    onClick = { choose(index) }).semantics { contentDescription = name },
                    contentAlignment = Alignment.Center) {
                    Box(Modifier.fillMaxWidth(.92f).height(80.dp).graphicsLayer {
                        val distance = abs(pager.getOffsetDistanceInPages(index)).coerceAtMost(1f)
                        scaleX = 1f - .28f * distance
                        scaleY = scaleX
                    }.clip(MaterialTheme.shapes.extraLarge).background(MaterialTheme.colorScheme.secondaryContainer),
                        contentAlignment = Alignment.Center) {
                        artwork(options[index])
                        if (centered) Icon(WatchPartyIcons.Check, null, Modifier.align(Alignment.BottomEnd)
                            .size(24.dp).background(MaterialTheme.colorScheme.inverseSurface, CircleShape).padding(3.dp),
                            tint = MaterialTheme.colorScheme.inverseOnSurface)
                    }
                }
            }
        }
        Text(label(options[pager.currentPage]), Modifier.padding(top = 6.dp), style = MaterialTheme.typography.labelLarge)
    }
    if (showAll) {
        AlertDialog(onDismissRequest = { showAll = false }, title = { Text(title) },
            confirmButton = { TextButton(onClick = { showAll = false }) { Text(stringResource(Res.string.close)) } },
            text = {
                LazyVerticalGrid(GridCells.Adaptive(88.dp), Modifier.heightIn(max = 420.dp).selectableGroup()) {
                    items(options.size) { index ->
                        val current = index == pager.currentPage
                        Column(Modifier.selectable(current, role = Role.RadioButton, onClick = {
                            showAll = false
                            choose(index)
                        }).padding(4.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                            Box(Modifier.size(52.dp).clip(MaterialTheme.shapes.large), contentAlignment = Alignment.Center) {
                                artwork(options[index])
                                if (current) Icon(WatchPartyIcons.Check, null, Modifier.align(Alignment.BottomEnd)
                                    .background(MaterialTheme.colorScheme.inverseSurface, CircleShape).size(18.dp),
                                    tint = MaterialTheme.colorScheme.inverseOnSurface)
                            }
                            Text(label(options[index]), style = MaterialTheme.typography.labelMedium)
                        }
                    }
                }
            })
    }
}
