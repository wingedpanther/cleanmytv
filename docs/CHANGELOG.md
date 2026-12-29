# Changelog

What changed in each CleanMyTV release, newest first. The latest one is at the top of the
[README](../README.md), and every release with its downloads is on the
[Releases page](https://github.com/wingedpanther/cleanmytv/releases).

## 0.15.7

Polish, rows that wrap like All apps, an unlock that lasts until the TV restarts, and Snowa TVs. CleanMyTV Home
is now 1.13.81.

- **Polish (#224):** CleanMyTV Home and the desktop app now speak Polish, thanks to tomsurtsey.
- **Rows as a grid:** a named row can wrap onto more lines like All apps, in Shelf, Split and Rail.
- **App lock (#222):** an unlock can last until the TV restarts, so waking from standby doesn't ask for the PIN.
- **Snowa TVs (#137):** CleanMyTV Home can take over Home there, and the app warns before the Huma launcher
  comes back, since it switches USB debugging off.

## 0.15.6

Your own fireplace video, a way to keep apps on that came back on, and launchers you installed start unticked
in Clean up. CleanMyTV Home stays 1.13.79.

- **Your own fireplace video (#131):** pick an MP4, MOV, MKV or WebM up to 64 MB. Home plays it muted, with
  the usual crackle on top.
- **Keep them on (#209):** when apps came back on after a TV update, you can leave them on, and CleanMyTV
  stops switching them off.
- **Orange TV (#209):** Hoppr is left to you in Clean up, since Orange TV's live channels need it.
- **Launchers you installed (#221):** Projectivy, FLauncher, ATV Launcher and Wolf Launcher start unticked in
  Clean up, under their real names, and so does any other launcher that is Home right now. CleanMyTV no longer
  takes them for the TV's own launcher.

## 0.15.5

Ukrainian, a real sky behind Glass, day and night looks that follow the sun, and an optional daily check for
apps that came back on. CleanMyTV Home is now 1.13.79.

- **Ukrainian (#214):** CleanMyTV Home and the desktop app now speak Ukrainian, thanks to shoorik007.
- **Real sky:** a third Glass backdrop with the sun, moon, stars and weather for your time and place.
- **Day and night looks** can switch at sunrise and sunset at your weather place.
- **Continue watching (#171):** hold OK on an app's tile to leave that app out of the row.
- **Check my TVs once a day:** an optional switch in Clean up that tells you when a system update switched
  apps back on.
- **Send a report** is on the Activity bar and next to Restore in Something broke (#209).
- **Haier TVs (#210):** Clean up warns about Haier's app manager, which switches apps back on at every start.

## 0.15.4

French, logos for input tiles, and Clean up remembers the list you used. CleanMyTV Home is now 1.13.77.

- **French (#207):** CleanMyTV Home and the desktop app now speak French, thanks to KThM.
- **Input tiles in mono and duotone (#206):** PlayStation, Nintendo Switch, Apple TV, Fire TV, Roku, Chromecast
  and SHIELD get their own logo, Xbox and other consoles a controller, and other HDMI inputs an HDMI plug.
- **HBO Max (#206)** shows the HBO logo in mono and duotone.
- **Clean up (#199)** opens on the list you applied last on this TV, and "came back on" says which list each
  app came from.
- **HBO Max, SBS On Demand and 9Now** are left to you in Clean up, like the other streaming apps.

## 0.15.3

More lists, a second way to start the screensaver, and fixes for TVs that keep Google TV's launcher on.
CleanMyTV Home is now 1.13.75.

- **Lists for 76 more TVs:** Clean up now has lists for 548 TVs from 149 brands.
- **Screensaver:** when the TV ignores Home's usual way to start it, Home tries TV Settings' own sleep action
  before saying it couldn't.
- **Grid (#203):** the first row in an app block shows its whole focus outline.
- **Google TV's launcher kept on:** Assistant results and Google TV screens you open stay up, and Home comes
  back in front if that launcher restarts its home screen.
- **Android's chooser:** when another launcher also claims Home, the Home screen step keeps the handover and
  tells you to pick CleanMyTV Home, then Always.
- **Skyworth and Coocaa TVs with a second user profile:** Google TV's launcher stays on, since the remote's
  app buttons crash without it. If an earlier run switched it off, the Home screen step turns it back on.
- **Apps on USB storage** show up on Home as soon as the drive mounts. Amlogic's `mboxlauncher` is known as a
  stock launcher.

## 0.15.2

Fixes for this week's reports from GitHub and Discord, and lists for five more TVs. CleanMyTV Home is now
1.13.69.

- **New lists:** Sony BRAVIA CT1, MECOOL KT1, Xiaomi MiTV-MZTU1, askey LP-502 and SHARP AQUOS-TVW24C, made
  from owners' shared lists (#163, #166, #169, #173, #193).
- **A TV that opens its own launcher at start (#200):** if setup leaves the TV's own launcher on, CleanMyTV
  Home now comes back in front of it a moment later, as it does on Fire TV. Yandex TV does this at every
  restart.
- **Xiaomi (#201):** Clean up no longer ticks the package behind the remote's Input button by default, since
  HDMI stopped working without it. Something broke > Remote names it.
- **Stan (#199):** Clean up leaves it to you, like the other streaming apps.
- **Glass (#197):** the debugging icon goes away once debugging is off. Holding OK to leave an app like YouTube
  no longer opens the app menu on Home.
- **Screensaver:** the Screensaver button starts it a moment after you let go, so letting go doesn't wake it,
  and Home says when the TV won't start it. New in Customize > TV and power: Back starts the screensaver, as
  on Google TV's own home.

## 0.15.1

Home is much faster on slow boxes, more of Customize works from the TV, and there are fixes for reports from
GitHub and Discord. CleanMyTV Home is now 1.13.68.

- **Faster:** on a Mi Box 4, moving along Shelf went from about 65 ms a frame to 13. Carousel went from 36 to
  14 and Fan from 36 to 12. Music bars redraw only themselves, at 30 frames a second on boxes with less than
  3 GB of memory.
- **Grid (#191):** fills the screen with music bars on, Favourites scrolls, and All apps looks like one more
  tile. Your named rows can be blocks too.
- **Carousel and Fan:** sharp app art on 4K TVs.
- **Fire TV:** Inputs and input tiles leave out HDMI ports, which Fire OS opens as channel setup instead.
- **Back from Wi-Fi** and other Settings screens now goes to Home.
- **Customize on the TV:** Undo after a one-press change, a question before removing a row, a folder or the
  PIN, Show Home to see a change, search that lands on the setting, and a TV and power section. New there:
  the slideshow's source, timing and Remove, background colour, glass behind Mono logos, Reset the look,
  and the fireplace crackle behind Home.
- **Screen time:** hiding the card or loosening the goal asks for the PIN. Two rows can't share a name.
- **Desktop app:** the Allow prompt, a sideload, putting themes on the TV and the restart check can be
  stopped. Private DNS checks the server answers first, with Set it anyway. Losing the TV says why and tries
  again by itself. A Formuler list for the Z11 Pro MAX and Z12 Ultra (#187, #189).

## 0.15.0

Three new home screen layouts, and Grid is one you arrange yourself. CleanMyTV Home is now 1.13.56. The new
layouts are fresh, so please [report anything odd](https://github.com/wingedpanther/cleanmytv/issues).

- **Carousel and Fan:** the dock's apps as big cards, like a phone's recent apps. Fan stacks them, Carousel
  lines them up. Both show what's playing, the weather and Glass's menus. Pictures are under
  [CleanMyTV Home](../README.md#cleanmytv-home).
- **Grid:** put the clock, weather, quick-settings icons, now playing, continue watching, favourites and
  screen time where you want them on a 12 by 6 grid. Drag them in the Layout tab, or use the arrow keys:
  Shift resizes and Delete takes a block off.
- **Music bars (#176):** in Glass, Grid, Carousel and Fan, tall bars rise behind the dock instead of over it.
- **App lock:** locked apps show their lock on Carousel, Fan and Glass too.
- **Another launcher (#186):** Use another launcher… works without CleanMyTV Home on the TV. Pick one,
  like Projectivy, and the TV's own launcher goes off so it can't take Home back.
- **Customize icon:** ticking it in Quick settings turns on Edit on the TV, which it needs.
- A new app icon and TV banner.

## 0.14.1

Fixes for bugs reported on GitHub and Discord since 0.14.0, and Brazilian Portuguese. CleanMyTV Home is now 1.13.54.

- **Restore after an update (#152):** Restore no longer greys out after the app is updated or installed
  in another folder. It finds the restore point it saved before.
- **Alexa Home Theater (#152):** Clean up leaves it on unless you tick it, warns about it on Fire TV, and
  Something broke > No sound turns it back on.
- **Another TV (#155):** click the TV's name in the sidebar to switch to another TV or add one.
- **Turning a package back on:** the Already off tab in Clean up says how.
- **Control centre:** the buttons at the bottom fit in every language, sticks and boxes no longer show
  volume and brightness they can't change, and All apps can be reached in Glass with an empty dock.
- **Boxes that report a newer Android than they run:** the app names the real version when Home can't go on.
- **onn boxes (#159):** an onn box the app doesn't know gets an onn list suggested.
- **Music bars and surround sound (#154):** when the TV sends Dolby or DTS over HDMI, Home keeps the bars
  off, since on some boxes they break that sound in other apps until a restart. Music bars has a switch to
  use them anyway.
- **Home that "does not exist" (#179):** a TV where another clean-up tool uninstalled CleanMyTV Home for its
  user kept it hidden after a new install. Installing now brings it back.
- **Glass and Continue watching (#162):** turning Continue watching off in Sections now takes it off Glass too.
- **App lock for shared TVs (#170):** with App lock's Customize Home switch on, moving, docking and hiding
  apps from the hold-OK menu ask for the PIN too.
- **Low-memory TVs (#156):** Android gives no app what Now playing needs on these, so the app and Home now say
  so instead of showing an empty section.
- **VPN:** Home's Wi-Fi icon shows a lock while a VPN is on.
- **Português (Brasil) (#174):** both apps speak Brazilian Portuguese, thanks to leandromborges7722.

## 0.14.0

Three new home screen layouts, themes people share, and screen time. The new layouts and themes are
fresh, so expect a few small glitches, and please [report them](https://github.com/wingedpanther/cleanmytv/issues).

- **Glass, Teletext and Bauhaus:** three new layouts for CleanMyTV Home. Pictures are under
  [CleanMyTV Home](../README.md#cleanmytv-home).
- **Community themes:** themes shared by other people come with the app. The first is Glass.
- **Frosted glass (#151):** the dock and the clock can sit on frosted glass made from your wallpaper.
- **Clock font**, menus in the theme's colours (#150), and a way to hide the All apps heading.
- **Screen time:** how long each app is on each day, with daily limits, a goal and a PIN, on the TV and
  in a new Screen time tab here.
- **Search this TV**, weather for the week (#143), a slideshow screensaver, notes on the TV and guest mode.
- **Something broke**, Share my list and a Health card in the desktop app, and Spanish (#138).
- CleanMyTV Home runs on Android 8, and fixes for YouTube TV (#140), remote buttons (#148) and the
  fireplace (#144).

## 0.13.4

- **Hold a button for a second job:** each remote button can do one thing when pressed and another
  when held down, set in Remote buttons on the TV or here.
- **Inputs as tiles:** each HDMI port can become a tile named as the Inputs menu names it, like PS5.
  Put it in the dock or a row, and one press switches to it.
- **Bedtime:** the TV turns off at a set time on the days you pick. A minute before, a note says so,
  and any button keeps it on for the night.
- **Apps that came back:** system updates often switch the bloat back on. Clean up now says when that
  happened and switches them off again in one click. CleanMyTV Home says so on the TV too.
- **Storage:** TV extras lists the apps taking the most space, and can remove updates from switched-off
  apps.
- **Back up the TV:** save the clean-up choices and Home's settings to a file, and restore them after a
  factory reset or on another TV.
- **Send a report:** one button in Activity saves a text file with what a bug report needs, ready to
  attach to a GitHub issue.
- **Check for updates (#133):** a button in the sidebar, and the app now checks every time it starts.
- **XGIMI projectors (#127):** picking an HDMI port switches straight to it.

## 0.13.3

- **Remote buttons and the Customize menu (#133):** with a button job set, the focus no longer jumps past
  Themes and wallpaper.
- **More space above the apps (#134):** it goes up to 80% now, and the first row always stays on screen.
  At the most, the dock sits at the bottom and the rest waits below until you press Down.
- **XGIMI projectors (#127):** Inputs opens XGIMI's own HDMI switcher.
- **Strong LEAP-NOVA stick (#132):** Google TV's launcher stays on there, since the stick restarts without
  it. CleanMyTV Home comes back in front after a Home press, as on Fire TV.
- **App order on the TV (#135):** the header above the grid is back to its normal height, so the apps
  show without scrolling. Thanks to harikrishna-salver.

## 0.13.2

- **Fire TV Settings stay open (#126):** on the Fire TV Stick 4K Max, Settings opened from Home no longer
  jumps straight back to Home. Thanks to humun.
- **Top space holds (#129):** after scrolling down the page and back up, the first row is back where you put it.
- **Start on the TV's channels (#128):** the TV's own tuner is in the list of inputs to open at power on.
- **Pairing** takes the TV address with the port after it, the way the TV's Wireless debugging screen shows it.

## 0.13.1

- **Uploads that pick up where they stopped (#121):** if the TV closes Home while the fireplace, a theme
  or a slideshow picture is going over, Home carries on with the part it already has. The app also tries
  a failed file once more before it gives up.
- **Rows run to the screen edge (#124):** apps slide off the side of the screen instead of being cut off
  short of it.
- **Mono icons with the Glow focus (#119):** the focused app is white with a black logo, like the top bar.
- **Where the Bing picture was taken (#123):** Bing's caption shows small in the bottom corner. Turn it
  off with **Show where it was taken**.

## 0.13.0

- **German:** the app and CleanMyTV Home now come in German, translated by WiesoBistnSuus from our Discord.
  Want CleanMyTV in your language? Ask on Discord: it's a spreadsheet, no coding.
- **Continue watching:** a row on Home with what you were part-way through, from Android's Watch Next list.
  It's a section, so you can move it or turn it off. Hidden apps stay out, and locked apps ask for the PIN.
- **Christmas theme:** a winter night with fairy lights and falling snow. **Snow** has its own switch under
  Wallpaper, so it works with any theme.
- **Power on (#94):** choose the input the TV opens when it comes on, and how long to wait first. The
  check-up also finds TVs that HDMI devices can't turn on, and fixes them.
- **Match frame rate** in TV extras, so films at 24 fps don't judder (Android 12 and later).
- **Hourly forecast** under the weather, off unless you turn it on in Widgets.
- **Grids for App lock and the app order (#117):** pick and move apps on a grid with the remote, plus Lock
  All and Unlock All. Thanks to harikrishna-salver.
- **Fixes:** the fireplace crackle plays on TCL TVs where it was silent (#118). Mono icons with the Glow
  focus show black on white (#119). The TV's wallpaper picker shows a preview. Home stays the Home app on
  Google TV 14 and Haier TVs that carry a hidden launcher entry.

## 0.12.0

- **Russian:** the app follows your computer's language and CleanMyTV Home follows the TV's. You can
  pick the app's language in the sidebar. Built on linaiven91-cyber's translation (#83).
- **Check-up after Clean up:** after Apply, Clean up checks the keyboard, the Home button, the remote's
  microphone and the screensaver, with a button to fix each. The Finish step has the same check.
- **Record a problem:** in the Activity drawer, record the TV's log while you make the problem happen,
  then save it as a file for your GitHub issue. Addresses and email addresses are taken out.
- **The keyboard stays after standby (#98):** on TVs that switch to the phone keyboard every time they
  wake, Home puts yours back straight away. **Keep my keyboard** turns it off.
- **Brightness (#74)** in Quick settings and as a remote button action, plus a Picture & sound row.
- **Fireplace (#116):** listed in the top bar and the TV's screensavers only while it's on the TV.
- **Search on the TV** goes straight to the setting. The PIN pad takes the keyboard's Delete key.

## 0.11.0

- **Each theme keeps its own look** (LimeNinja's idea): change the look on the TV while a theme is on,
  and that theme keeps it. That covers colours, tile sizes, glass, dimming, shading, spacing and music
  bars. Switch themes and each one comes back the way you left it, at the day and night switch too.
  Rows, folders, App lock and buttons stay the same for every theme. **Forget changes** puts a theme back.
- **Save to the TV:** the Look tab saves the TV's look and wallpaper as a theme on the TV, next to the
  built-in ones, or updates the theme with that name. On the TV, **Save this look as a theme** does the
  same. Putting the built-in themes on the TV again keeps the ones you saved.
- **The keyboard stays (#98):** on TVs that switch to the phone-remote keyboard at every restart, Home
  now puts yours back. The 0.8.0 fix couldn't see the TV's keyboards. Clean up also leaves on any app
  that carries a keyboard, like Google's speech services.
- **Copy for a bug report** lists the TV's apps, on and switched off, and its keyboard. New TV lists
  are made from that.
- **App lock:** with App lock on, showing hidden apps or resetting the app order in the editor asks for
  the PIN (thanks harikrishna-salver).
- **Smoother Home:** the layout is worked out once per change instead of on every redraw, and the app
  colour wash and the sunrise no longer redraw the whole screen while they fade.
- **Editor colours:** with a white or near-white accent, the editor marks picked items in its own blue,
  so they don't look focused.
- **TCL 75Q6C** shows on the TCL 55Q6CX1 list. They share the G08 board.

## 0.10.0

The big one: **CleanMyTV Home can now be set up from the TV itself.** Turn on **Edit on the TV** in the
desktop app once, and a Customize icon in Home's top bar opens an editor you drive with the remote.

- **Customize from the remote** (thanks harikrishna-salver for the editor, #95): layout and sections,
  rows and folders, look and shading, themes and wallpaper, widgets, apps, remote buttons, App lock,
  music bars, the fireplace, the greeting and names. It wears your theme's colours, and it has its own
  PIN switch in App lock.
- **Search settings:** type "font", "PIN", "photo" or "sleep" and jump straight to the setting.
- **Photos from your phone:** scan a QR code on the TV and send a photo as the wallpaper or into the
  slideshow. No computer, and no storage permission.
- **Home updates itself:** when a new version is out, an update icon shows in the top bar, with the
  release notes, and Android's own installer does the rest. Your settings stay.
- **Sleep timer:** 15 minutes to 2 hours, from a top bar icon or a remote button, with "Sleeps at"
  under the clock.
- **Daily limits:** give an app so many minutes a day; after that it needs the PIN for the rest of the day.
- **Idle screen styles:** the clock in the corner, a big clock, or your photos with the clock.
- **Fonts:** usual, condensed, serif or casual. Themes carry the font.
- **Bing every day:** Bing's new picture becomes the wallpaper each day.
- **Fixes:** Rail lines the weather and date up under the clock; square tiles in All apps line up with
  the heading; Mono cuts the marks out of more logos, like RTL+ and Nova Video Player (#113); Home's
  menus use your accent instead of green (#112); setting a PIN on the TV uses Home's own number pad.

## 0.9.0

- **Linux:** an AppImage for 64-bit Linux (#109, thanks Morditux).
- **Recently used:** a Home section with the last 8 apps the TV opened, newest first, however they were
  opened. Turn it on under Layout → Sections (#85).
- **Shading:** sliders for how strong the top and bottom shades over the wallpaper are and how far they
  reach, and the same for the app colour wash. Themes and day and night looks carry them.
- **Long press:** letting go of OK no longer picks Move from the menu.
- **HEIC pictures:** iPhone and Mac photos work as wallpapers and in the slideshow (on a Mac).
- **Pairing:** when it fails, the app says why: a wrong code, a closed pairing window, a TV that's off, or
  another device on the TV's address. The example port numbers that looked real are gone from the form.
- **Tile shape** shows under Banners too, with a note on how to change it.
- **Windows:** the installer stops on Windows 8.1 and older, and on 32-bit Windows, and says why (#107).
- **Mac:** the app names the network services it looks for, so macOS asks for local network access (#65).
- **TCL:** Clean up leaves the TCL Home phone app's packages on unless you tick them (#81).
- **CleanMyTV Home on its own:** each release has the launcher's APK, for updating it without the desktop app.

## 0.8.0

- **Remote buttons stay on.** Home turns its button service back on after a reboot, or when the TV
  switched it off, so mapped buttons keep working (#78).
- **Weather from MET Norway** when the network blocks Open-Meteo (#76, #80).
- **Inputs:** Live TV shows once, even on TVs with a tuner per broadcast type, and a new switch hides
  it (#50).
- **Bluetooth button:** on TVs that block the pairing screen, it opens Settings instead (#97).
- **Rename the Quick settings buttons** and the All apps title (#67).
- **Mono icons** cut the shape out of single-colour icons (#91).
- **Save a snapshot** of the TV screen to your computer (#92).
- **Xiaomi:** Clean up and Finish say when USB drives stop working while debugging is on (#71).
- **Memory:** free memory under the clock, and a Clean memory button that closes apps left running in the
  background, on Android 9 to 13. Android 14 doesn't let one app close another.
- **Day and night looks:** save one look for the day and one for the night, and Home swaps them at the times
  you set. Any theme works, shared ones too.
- **Mono glass:** a slider for how much the tile behind each logo shows. Glow focus no longer fills Mono tiles.
- **Mice and air mice:** point at a tile to move to it, click to open it.
- **No more green haze:** the shade over the wallpaper uses your background colour (#102).
- **Dock:** tiles grow past 100% (#89), and the dock stays where Space above the apps puts it (#90).
- **Volume:** holding a volume button repeats again on TVs where remote buttons stopped it. Home only listens
  to buttons while one is mapped (#87).
- **Keyboard:** on TVs that switch back to their own keyboard at every restart, Home puts yours back (#98).
- **Clean up:** Netflix, YouTube, YouTube Music, Prime Video and other streaming apps stay on unless you tick them.
- **Another launcher:** one you installed with Install an app can be Home instead (#82).
- **Keep Google TV's launcher on:** for TVs where Apple TV or Netflix stop playing, or Google Photos albums
  won't load, without it (#99, #88). CleanMyTV Home comes back in front after a Home press.
- **Update from the app (#93):** when a new version is out, Update now in the sidebar downloads it, checks it
  against the release's checksums, installs it and opens CleanMyTV again. This starts with the version after
  this one.
- **Long press an app on Home** for Move, Hide, App info and Uninstall. Move lets the arrow keys put the app
  anywhere in the dock, All apps or its row, with no computer needed.
- **Back to the input at power on:** if the TV went to sleep on HDMI or TV channels, it wakes up there (#94).
- **Fire TV:** installing no longer reports an error, CleanMyTV Home only comes back in front of Amazon's home
  screen, and Clean up says which Amazon apps Fire OS won't let go.
- **Volume with mapped buttons:** a volume press pauses the button service for 4 seconds, so holding it repeats.
- **Clean up** keeps the keyboard you type with on, whatever the list says.
- **472 TV lists from 129 brands**, up from 371.

## 0.7.2

- **Fireplace on every TV.** The fireplace now goes onto the TV through CleanMyTV Home itself, instead
  of the folder that Fire TV, Xiaomi boxes and some TCL TVs refused (#70).
- **Fire TV:** CleanMyTV Home comes back in front when Fire OS opens its own launcher, as long as remote
  buttons are on. Thanks Sean Warren.
- **USB drives and YouTube ads:** Clean up no longer ticks Media Player, its gallery and video player,
  Android's storage apps, or the TV's web viewers by default (#71, #55).
- **Mac:** when macOS never shows the Local Network switch, the Connect screen gives a Terminal command
  that starts the app with Terminal's network access (#65).
- **Phone apps in an Other apps folder:** apps with no TV picture can move out of the dock and grid into
  one folder (#3).

## 0.7.1

- **Install an app.** A new step in the sidebar. Drop an .apk on it, see the app's name, version and
  whether the TV has it already, then install it. A warning about apps from outside the Play Store
  stays on top, and if Android refuses the app, the app says why in plain words.
- **Back on the home screen** stays on Home instead of closing it (#69).
- **The theme picker on the TV** shows the picture of the theme you're on (#68).
- **Now playing** goes away when the music or video stops, or after 10 minutes paused (#66).
- **Clean & launch** leaves the Google screensaver, phone remote, casting and voice on, like Clean up
  does. Thanks nasd223.
- **Copy for a bug report** shows your home folder as ~, so it doesn't paste your computer's user
  name. Thanks nasd223.
- The restart check no longer mistakes Settings' fallback screen for a working home screen. Thanks
  nasd223.

## 0.7.0

- **Fireplace.** A real log fire with its crackle, looping without a seam. Show it full screen from an
  icon or a remote button, make it the screensaver, or put it behind Home. The app downloads it once
  (about 11 MB) and sends it to the TV. Set it to turn off after 30 minutes, 1 or 2 hours, and the fire
  fades before the TV sleeps.
- **Live TV in Inputs.** The TV's own tuner is first in the Inputs menu and opens your channels (#63).
- **Slideshow.** Up to 12 of your pictures, or the current theme's three, change every 5 to 60 minutes
  (#56).
- **Make your own theme.** Start from a built-in theme, pick the accent, a second colour, the background
  and the picture style, and see it before it goes on the TV.
- **Google screensaver.** TV extras switches Google's Ambient screensaver apps back on and makes it the
  screensaver again (#57).
- **Clean up after a firmware update.** It lists packages you switched off that came back on, with one
  button to switch them off again.
- **Help when Connect fails.** The app names the likely cause: macOS blocking local network access,
  another network, a VPN, or the pairing port typed into Connect.
- Folders and your name in the greeting take the theme's accent.




https://github.com/user-attachments/assets/4e3eb18a-d196-4a51-8d0e-93ce98e11913
