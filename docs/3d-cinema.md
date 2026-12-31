# Private 3D cinema

Desktop web · Product and interaction specification · 2026-12-29

## One party, two views

Any of the eight members can open **3D** from the party toolbar. The first successful entry creates one private cinema for that party. Everyone keeps the same room, invitation, identity, media source, chat and optional voice call. There is no second admission to the party. The cinema ticket is a game item.

Classic remains the default. Members in Classic keep their personal controls and the usual party call. They do not download the venue or receive movement updates. They appear together in the back row as stationary avatars facing the screen. Only actual members have an avatar. Opening 3D replaces that person's ghost with a controllable character. Returning to Classic releases the active seat and brings the ghost back. Leaving the party removes the character.

The first release targets a desktop browser with WebGL 2, a keyboard and a mouse. The web toolbar offers entry on fine-pointer, hover-capable screens at least 760 CSS pixels wide. Native and touch clients continue in Classic. Entry waits for connection and any committed group synchronization to finish.

## From the street to a seat

1. **Arrive outside.** Everyone starts on the pavement, even after the film has started. The marquee, lobby and auditorium displays and the personal timer show the same countdown. The screen also communicates when the venue is between shows.
2. **Buy admission.** Approach the staffed ticket window on the left and press **E**. A ticket belongs to this member for the life of this party cinema. The booth can sell it before a film is chosen.
3. **Explore the foyer.** Walk through the glass entrance. On the left, the concession attendant sells popcorn and soda. On the right, the wardrobe mirror previews cast, outfit, color and accessory choices. Both stops are optional.
4. **Scan and enter.** Use **E** at the auditorium scanner. The doors admit ticket holders. Returning to the lobby for a refill keeps admission for this visit. Returning from Classic starts on the street again, with the existing ticket available to scan free.
5. **Choose a chair.** Walk past the ghost row and approach a seat. The prompt shows its row and number. Press **E** to sit. A seat is exclusive, including during Focus or recovery from a fall. The server resolves simultaneous claims. Standing voluntarily releases the seat immediately.
6. **Watch together.** The same video plays in perspective on the auditorium screen. When seated during projection, press **F** to enter Focus. Press **F** again or use **Back to seat** to return. Use **Back to Classic** to resume personal playback from the current scene.

Movement is first person, with visible hands, grounded walking, sprinting, automatic steps and collision against the building, counters and seating. There is no teleport past the ticket booth or to a chair. Reconnecting after a brief interruption restores an existing visit.

## Showing rules

| Event | Result |
| --- | --- |
| First entry before movie selection | Open the building, booth, concessions, wardrobe and auditorium. Wait for a source. |
| First entry with a movie already selected | Begin a single 120-second countdown. Sample the owner's current position when it reaches zero. |
| New source selected in an existing cinema | Start a fresh 120-second countdown. Open the film at its beginning. |
| Late entry | Show the remaining countdown or the current scene. Entry never restarts either. |
| All members switch to Classic | Keep time for the showing while the party stays active. Keep tickets, inventory and balances. |
| Owner ends or changes an active film from the cinema menu | Explain the effect on everyone and require confirmation. Cancel preserves the showing. A ready replacement starts its own countdown. Classic keeps its existing source controls. |
| Credits finish | Raise the lights, return Focus viewers to their seats and leave the venue open. Allow the next film without a second ticket or scan for seated viewers. |

If the owner advances from 30:00 to 32:00 during the initial countdown, cinema viewers join at 32:00. Once the film starts, the cinema clock runs independently. No viewer, including the owner, can pause, rewind or skip in 3D or Focus. A Classic pause or seek affects only the intended Classic players. The cinema never stops for a sync invitation or a slow device.

Each viewer uses the existing player and their own stream or [local copy](local-file-contract.md). A missing or unsuitable copy affects that viewer alone. They can still explore, talk, use the phone and select a copy. The auditorium screen and the personal controls offer selection or retry. A recovered player rejoins the current scene. Projection audio is quiet outside the auditorium and during the countdown. Returning to Classic restores the previous mute setting.

Focus requests browser fullscreen and uses the available viewport if the browser declines. The film, captions, audio selection and voice session continue on the same player. Focus removes the cinema HUD after inactivity and prevents hits, tumbles and item use. Volume, available track controls and the microphone remain usable. A source change or the end of the showing returns viewers to their seats.

## Concessions and physical play

The following starting values are implementation defaults. The backend supplies them to the HUD.

| Purchase | Coins | What it buys |
| --- | ---: | --- |
| Allowance | 25 | One grant per showing. Early spending counts against the first showing. |
| Admission | 5 | One ticket across all films in this party cinema. These coins stay reserved until purchase. |
| Popcorn | 4 | A tub with five portions. |
| Soda | 3 | A cup with five sips. |
| Refill | 1 | Restore a carried container to five portions, including when empty. |

A member can carry one tub and one cup. Handing an item to a nearby friend transfers the container and remaining contents. Giving requires space in the recipient's hands. Throwing popcorn spends a portion. Throwing soda spends the cup and its remaining contents. Return to the counter for a replacement. A full container cannot be refilled. Low funds and occupied seats have explicit feedback.

A popcorn hit produces a visible reaction. A direct drink hit can knock a seated friend to the floor. The affected player sees a brief external view of their tumble, then regains first-person control at floor level. Press **E** to stand and **E** at the held chair to climb back in. The chair stays held until the player returns or walks more than 2.25 metres away. Recovery starts after about 0.9 seconds. Protection lasts four seconds from the hit. Reduced motion softens the camera transition. Focus protects the entire viewing session.

## Appearance, expression and visual direction

Use [Ultimate Theater Simulator](https://store.steampowered.com/app/1541370/Ultimate_Theater_Simulator/) as the overall visual reference. The original watchparty neighborhood cinema has a brick exterior, an illuminated marquee, poster cases, practical glass and metal fixtures, staffed counters, stylized people, curtained walls, aisle lighting, patterned carpet and upholstered seats. Use the same first-person simulator treatment for the interface. Keep time and funds in peripheral readouts, show keys beside contextual actions and use a compact inventory strip. The phone, wardrobe, menu, concessions and Focus controls share that design.

Preview four cast members, four outfit choices, eight colors and five accessory choices in the wardrobe mirror. Saving shares the accepted appearance with the party and remembers it in this browser when local storage is available. Cancel discards the preview. Classic profile pictures stay independent.

The [reference gesture set](https://steamcommunity.com/achievements/3400930) informs eight original character performances. Choose shock, doze, fist slam, raise hand, no, taunt, embarrassment or pointing. Friends see the pose and facial response. Gestures do not spend items or change the microphone.

## Voice and phone

| Listener | What they hear |
| --- | --- |
| On the street, in the lobby or seated in 3D | Directional voice with distance attenuation. Walls and closed doors reduce or block audibility. Classic voices come from their back-row avatars and remain clear in the auditorium. |
| In Classic | The regular party conversation, including people in different parts of the venue. |
| In Focus | The regular conversation and film. Footsteps, impacts and other cinema effects fall silent. |

Joining voice is explicit. Changing views preserves microphone state. Distance is a local listening effect. **Classic and Focus can hear the whole call.** Walking away cannot create a private conversation.

Open the phone to read and send messages in the [same party chat](chat-contract.md). A discreet unread indicator appears in 3D. While typing, normal gameplay keys are suspended. Closing the phone restores the hand view. The existing composer preserves the draft and handles delivery and retries.

## Keyboard and mouse

Closing the last cinema panel or dialog restores mouse look automatically if the camera had captured the pointer. Escaping mouse look during gameplay leaves the cursor free.

| Input | Action |
| --- | --- |
| W A S D, Shift | Walk, hold Shift to sprint |
| Click the scene, move the mouse | Capture the pointer and look around. Drag or use arrow keys when capture is unavailable. |
| E | Interact, buy, scan, sit, stand or get up |
| 1 / 2, mouse wheel | Select popcorn or soda |
| Q, captured secondary click | Eat or sip |
| X, captured primary click | Throw the selected item |
| G | Give the selected item to a nearby friend in view |
| R | Hold, hover and release for a reaction, or open and choose with 1–8 or a click |
| T, Ctrl+Enter | Open the phone, send the draft |
| V | Join voice or toggle the microphone |
| F | Enter or leave Focus while seated during the film |
| C | Cinema menu, control guide, reduced motion, owner actions and return to Classic |
| Escape | Close a panel, exit Focus, release the pointer or open the menu according to context |

## Recovery and acceptance

- Show a cancellable loading state. If WebGL, assets or the optional module fail, restore Classic with an explanatory notice. Preserve the existing player, chat, connection and microphone.
- During a graphics interruption, show recovery progress and stop accepting movement. Restore the scene when the context returns. On a prolonged loss, fall back to Classic.
- During a network interruption, indicate reconnection. Retry automatically and hold the position and seat for up to 30 seconds while membership remains valid. Restore the existing showing after a server restart. After that, return the member to the ghost row. A new visit starts outside and preserves their purchases while their membership remains valid.
- Show a recovery action for blocked autoplay or voice. Small clock variations are tolerated. Correct sustained or significant drift privately. Keep sensitive data out of [diagnostics](runtime-diagnostics.md).
- Support English and Persian, mirrored layouts, larger text, keyboard navigation, visible focus, readable status cues and the system reduced-motion preference. The immersive venue uses its own lighting in both app themes.
- Verify a full walk with Classic and 3D members, a mid-film start, invalid purchases, simultaneous seat requests, physical recovery, an eight-member party, missing media, loss of graphics or network, a second showing and a return to the same player. Keep test media and captures local.

See the [shared requirements](requirements.md), [design decisions](design-decisions.md), [realtime contract](cinema-contract.md) and [browser implementation notes](../clients/web/scripts/cinema/README.md).
