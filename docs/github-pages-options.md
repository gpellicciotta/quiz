# GitHub Pages Options
Options for starting a quiz from a static page on GitHub Pages, explored on 2026-12-28.

Nothing here is built or decided.
The [requirements](requirements.md#scope) still leave out internet hosting.

---

## Question
Can someone open a page on GitHub Pages and start a quiz on their home network from there?

Not as the project stands.
GitHub Pages serves only static files, and a quiz needs one running process that holds the game state.
Today that process is [server.js](../src/server.js), which needs Node.

Three options come closer.
Only the browser-hosted game works without an install.

---

## Launcher Page
The page explains the setup and links to the local server, such as `http://quiz.local:{{port}}`.

- Someone still installs and runs the Node server.
- The only gain is a memorable address.

---

## Pages-Hosted Screens with a Local Server
GitHub Pages serves the three screens, and they call the Node server on the home network.

- The page uses HTTPS and the server uses HTTP, so browsers block the calls as mixed content.
- Chrome 142 and later lifts the block after a permission prompt, says the [Chrome announcement](https://developer.chrome.com/blog/local-network-access).
- That exemption covers `fetch()` to a private IP address or a `.local` name.
- The announcement does not say whether it covers `EventSource`, which the screens use for live updates.
- The announcement names no other browsers, so Safari and Firefox are unverified.
- Someone still installs and runs the Node server.

---

## Browser-Hosted Game
The browser tab of the host takes the place of the server.
The other devices connect to that tab directly over WebRTC, and nobody installs anything.

### Signaling Service
A browser tab cannot listen for incoming connections or find other devices on the network.
Two browsers must therefore first swap their connection details: an offer, an answer, and their network addresses.
WebRTC leaves that swap to the application, says the [MDN connectivity guide](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Connectivity).

A signaling service is a small message relay on the internet that does this swap.
It passes a few small messages between devices that name the same game code.
After the swap the devices talk directly, and the relay carries no game traffic.

The service could live in three places:
- The free cloud server of [PeerJS](https://peerjs.com/) needs no hosting, but states no limits or uptime guarantee.
- An own relay, such as PeerServer or a small cloud function, needs hosting outside GitHub Pages.
- Swapping the details by hand with QR codes needs no service, but takes two scans per player.

### Quiz Evening
1. The host opens the page on a laptop and loads a quiz file from disk.
2. The host tab creates the game in memory and registers its game code with the signaling service.
3. The screen shows a QR code that points to the same page, with the game code.
4. The phone of a player loads the page and sends its offer to the signaling service.
5. The service passes the offer to the host tab, and the answer of the host back to the phone.
6. A direct connection opens between the phone and the laptop, and all game traffic uses it.
7. The host tab runs the rules and sends each device only its own view.

A phone that sleeps drops its connection and repeats steps 4 to 6.
The signaling service must therefore stay reachable for the whole evening.

### Code Changes
- The host tab calls the rules in [game.js](../src/game.js), which imports nothing and runs in a browser unchanged.
- The quiz parser in [questions.js](../src/questions.js) imports no Node module either.
- The direct connection replaces the HTTP routes and the event stream of [server.js](../src/server.js).
- The page transport sits in `postJson` and `connectEvents` of [common.js](../src/web/assets/common.js).
- Pictures travel over the direct connection, because no `/media/` route exists.
- The saved game moves from a file to browser storage.
- The PDF export and the quiz catalog in [quizzes.js](../src/quizzes.js) need Node and stay on the command line.

### Constraints
- Every device needs internet access to load the page and to reach the signaling service.
- Quiz files cannot sit on GitHub Pages, because players could download the answers.
- The host tab must stay open and awake, so the host device is a laptop.
- The scope in the [requirements](requirements.md#scope) changes, because the game then depends on internet services.

### Connection Risk
Direct connections on one home network are not guaranteed.
Browsers hide local addresses behind `.local` names in the connection details.
The [draft that defines this](https://datatracker.ietf.org/doc/html/draft-ietf-mmusic-mdns-ice-candidates) notes that some networks disable the lookup of those names.
That draft dates from 2021 and has expired, and its own tests saw reduced connectivity.
The fallback is a TURN relay server, which does carry the game traffic and needs hosting.

Only a test on real home networks shows how often the direct connection fails.
A small connection test between a host page and a player page comes before any rework of the game.

---

## Verification
- The Chrome, MDN, PeerJS, and draft pages linked above were fetched and read on 2026-12-28.
- The statements about the code were checked against the sources on that date.
- No option was prototyped or tested.
- The behavior of sleeping phones and the transfer of pictures over WebRTC come from general knowledge.
