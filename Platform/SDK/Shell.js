const Test = require("node:test");
const Assert = require("node:assert/strict");
const Fs = require("node:fs");
const Path = require("node:path");
const Setup = require("../Zero/Setup.js");

const Page = Fs.readFileSync(Path.join(__dirname, "..", "Zero", "Shell.html"), "utf8");

Test("the minimum size in Setup matches the media query that fades the app out", function () {
  const Query = "@media (max-width: " + (Setup.Minimum.Wide - 1) + "px), (max-height: " + (Setup.Minimum.High - 1) + "px)";
  Assert.ok(Page.includes(Query), "missing: " + Query);
});

Test("below the minimum the page fades to the message, and fades back, with no cut", function () {
  const Block = Page.slice(Page.indexOf("#Small {"));
  Assert.ok(/#Small \{[^}]*opacity: 0[^}]*transition: opacity \.3s ease/.test(Block));
  Assert.ok(/#Root \{ opacity: 0 !important; pointer-events: none; transition: opacity \.3s ease;/.test(Block));
  Assert.ok(/#Small \{ opacity: 1; \}/.test(Block));
  Assert.ok(Page.includes('<div id="Small" role="status">Screen Too Small.</div>'));
  Assert.ok(/#Small \{[^}]*color: #fff[^}]*justify-content: center[^}]*align-items: center|#Small \{[^}]*align-items: center[^}]*justify-content: center[^}]*color: #fff/.test(Block));
});

Test("the Account page never scrolls and folded parts can not be scrolled by focus or autofill", function () {
  Assert.ok(/\.Account \{ position: fixed; inset: 0; overflow: hidden; overflow: clip; background: var\(--Night\); \}/.test(Page));
  Assert.ok(/\.Account\.Profile5 \{ overflow-y: auto; overscroll-behavior: none; \}/.test(Page));
  Assert.ok(/\.Middle \{[^}]*height: 100%/.test(Page));
  Assert.ok(!/\.Middle \{[^}]*min-height: 100vh/.test(Page));
  Assert.ok(/\.Inner \{[^}]*overflow: hidden; overflow: clip/.test(Page));
});

Test("the page fade-out time in the boot script equals the root's opacity transition, so the swap happens when it is fully faded", function () {
  const Fade = Number(/Fade: (\d+),/.exec(Page)[1]);
  const Root = /#Root \{[^}]*transition: opacity ([\d.]+)s ease/.exec(Page)[1];
  Assert.equal(Fade, Number(Root) * 1000);
});

Test("every animation grows from the center: no sideways or vertical movement anywhere in the page", function () {
  Assert.ok(!/translate/i.test(Page));
  Assert.ok(/\*, \*::before, \*::after \{ transform-origin: center; \}/.test(Page));
  Assert.ok(!/transform-origin: (?!center)/.test(Page));
});

Test("there is no TOS popup: no modal, sheet or checkbox styles are left, the TOS link is underlined in the footer colour, and no scrollbar anywhere", function () {
  Assert.ok(!/\.(Modal|Sheet|Head4|Part|Done|Check|Tick|Say) /.test(Page));
  Assert.ok(!/\.Title \{/.test(Page));
  Assert.ok(/\.Terms \{ color: inherit; text-decoration: underline; text-decoration-color: currentColor;/.test(Page));
  Assert.ok(/\* \{ scrollbar-width: none; -ms-overflow-style: none; \}/.test(Page));
  Assert.ok(/\*::-webkit-scrollbar \{ display: none; \}/.test(Page));
  Assert.ok(!/translate/.test(Page));
});

Test("the card's changes use one slow-fast-slow curve and stay snappy", function () {
  Assert.ok(/--Curve: cubic-bezier\(\.65, 0, \.35, 1\)/.test(Page));
  Assert.ok(/\.Fold \{[^}]*grid-template-rows \.26s var\(--Curve\)/.test(Page));
  Assert.ok(/\.Word \{[^}]*opacity \.2s var\(--Curve\)/.test(Page));
});

Test("the sidebar follows REDLINE's nav: 92 px wide, centered 44 px buttons with 21 px icons, 18 px gap, gray that turns white when open", function () {
  Assert.ok(/#Side \{[^}]*width: 92px/.test(Page));
  Assert.ok(/#Side \.Nav \{[^}]*justify-content: center; gap: 18px/.test(Page));
  Assert.ok(/#Side button \{[^}]*width: 44px; height: 44px[^}]*color: #949494/.test(Page));
  Assert.ok(/#Side button svg \{[^}]*width: 21px; height: 21px/.test(Page));
  Assert.ok(/#Side button\.On \{[^}]*color: #fff/.test(Page));
  Assert.ok(/body\.Home #Root \{[^}]*left: 92px; top: 22px; right: 22px; bottom: 22px[^}]*border-radius: 22px/.test(Page));
});

Test("the page carries the S as its favicon, the same drawing as the sidebar mark", function () {
  Assert.ok(Page.includes('<link rel="icon" type="image/svg+xml" href="Letter.svg">'));
  const Letter = require("node:fs").readFileSync(require("node:path").join(__dirname, "../Zero/Letter.svg"), "utf8");
  const Icons = require("node:fs").readFileSync(require("node:path").join(__dirname, "../Zero/Icons.js"), "utf8");
  for (const Path of Letter.match(/d="[^"]+"/g)) Assert.ok(Icons.includes(Path.replace(/"/g, '\\"')), Path);
  Assert.equal(Letter.match(/d="/g).length, 1);
});

Test("Sups: the screen styles, the viewer fades and scales from the center, nothing translates", function () {
  Assert.ok(/<script src="Sups\.js"><\/script>/.test(Page));
  Assert.ok(/\.Viewer\.Open \{[^}]*transform: scale\(1\)/.test(Page));
  Assert.ok(/\.Shutter \{[^}]*border-radius: 50%/.test(Page));
  Assert.ok(/\.Dest\.On/.test(Page));
  Assert.ok(/\.Stage \{[^}]*aspect-ratio: 9 \/ 16/.test(Page));
  Assert.ok(/\.Blink\.Hit \{ opacity: 1; transition: none; \}/.test(Page));
  Assert.ok(!/translate/.test(Page));
});

Test("Camera: the free space beside the frame carries the Account's 3D waves, clipped inside their columns so they never touch the frame", function () {
  Assert.ok(/\.Deck \{[^}]*grid-template-columns: minmax\(0, 1fr\) auto minmax\(0, 1fr\)/.test(Page));
  Assert.ok(/\.Rule \{[^}]*overflow: clip[^}]*pointer-events: none/.test(Page));
  Assert.ok(/\.Rule \.Wave\.Top \{[^}]*right: 24px/.test(Page));
  Assert.ok(/\.Rule \.Wave\.Low \{[^}]*left: 24px/.test(Page));
  Assert.ok(!/translate/.test(Page));
});

Test("Messages reuse the Account's motion verbatim: its tabs, folds, crossfading word and curve, with nothing sliding", function () {
  const Source = require("node:fs").readFileSync(require("node:path").join(__dirname, "../Zero/Messages.js"), "utf8");
  for (const Name of ["Tab", "Fold", "Inner", "Word", "Go", "Split", "Drawer", "Send", "Rise"]) Assert.ok(new RegExp('"[^"]*\\b' + Name + '\\b').test(Source), Name);
  Assert.ok(/\.Fold \{[^}]*grid-template-rows \.26s var\(--Curve\)/.test(Page));
  Assert.ok(/\.Convos \{[^}]*scrollbar-width: none[^}]*overscroll-behavior: none/.test(Page));
  Assert.ok(/\.Scroll \{[^}]*overflow-y: auto[^}]*scrollbar-width: none/.test(Page));
  Assert.ok(!/translate/.test(Page));
});

Test("Messages: the two panels line up with the top of the S logo and sit centered, with the same gap above, below and to the right", function () {
  const Mark = /#Side \.Mark \{[^}]*top: (\d+)px/.exec(Page);
  const Flush = /body\.Home\.Flush #Root \{[^}]*top: (\d+)px; right: (\d+)px; bottom: (\d+)px/.exec(Page);
  Assert.ok(Mark && Flush);
  Assert.equal(Flush[1], Mark[1]);
  Assert.equal(Flush[1], Flush[2]);
  Assert.equal(Flush[1], Flush[3]);
  Assert.ok(/body\.Home\.Flush \{ background: var\(--Bg\); \}/.test(Page));
});

Test("the app has no gradients anywhere: not in the styles and not in the screens", function () {
  const Fs2 = require("node:fs");
  const Where = require("node:path").join(__dirname, "../Zero");
  for (const Name of ["Shell.html", "Sups.js", "Messages.js", "Settings.js", "Contacts.js", "Parts.js", "Screens.js", "Mark.js"]) {
    Assert.ok(!/gradient/i.test(Fs2.readFileSync(require("node:path").join(Where, Name), "utf8")), Name);
  }
});

Test("Chats is two separate panels: a title header with bare New Chat and Friends icons, a pill search, Sups as ringed circles with no names or filter chips, and pill rows", function () {
  const Source = require("node:fs").readFileSync(require("node:path").join(__dirname, "../Zero/Messages.js"), "utf8");
  Assert.ok(/Class: "Icon6"[^}]*AriaLabel: "New Chat"[^}]*Icons\.Pencil/.test(Source));
  Assert.ok(/H\("div", \{ Class: "Top6 Bar6" \}, Seek, Pals, Plus\)/.test(Source));
  Assert.ok(!/Text: "Chats" \}/.test(Source));
  Assert.ok(/\.Chats3 \.Pane \{[^}]*background: var\(--Panel\); border-radius: 40px/.test(Page));
  Assert.ok(/\.Mail \.Pane \{ border-radius: 40px; \}/.test(Page));
  Assert.ok(!/\.Chats3 \.(Inbox|Side2) \{[^}]*box-shadow: inset/.test(Page));
  Assert.ok(!/Chips6|Name8/.test(Page));
  Assert.ok(/\.Chats3 \.Seek6, \.Chats3 \.Convo, [^{]*\{ border-radius: 999px; \}/.test(Page));
  Assert.ok(/\.Chats3 \.Reply, [^{]*\{ border-radius: 22px; \}/.test(Page));
  Assert.ok(/\.Ring8 \.Halo8 \{[^}]*border-radius: 50%[^}]*box-shadow: inset 0 0 0 2px var\(--Accent\)/.test(Page));
  Assert.ok(/\.Chats3 \.Convo\.On \{ background: var\(--Pill5\); \}/.test(Page));
  Assert.ok(/\.Icon6 \{[^}]*background: none/.test(Page));
  Assert.ok(/\.Square\.Back5 \{ display: none; \}/.test(Page));
  Assert.ok(/\.Square \{[^}]*width: 44px; height: 44px[^}]*background: var\(--Well\)/.test(Page));
});

Test("the empty texts are centered on the screen, not their panel, and the New Chat pencil is the sidebar's gray", function () {
  Assert.ok(/\.Hollow \{[^}]*position: fixed; inset: 0[^}]*place-items: center[^}]*pointer-events: none/.test(Page));
  Assert.ok(/\.Square \{[^}]*color: #949494/.test(Page));
  Assert.ok(/#Side button \{[^}]*color: #949494/.test(Page));
});

Test("inbox rows: the name is white, the latest message is gray and cut with an ellipsis, nothing else", function () {
  Assert.ok(/\.Convo \.Prev \{[^}]*overflow: hidden; white-space: nowrap; text-overflow: ellipsis/.test(Page));
  Assert.ok(/\.Convo \.Big \{ color: #fff/.test(Page));
  Assert.ok(!/\.Pip\b/.test(Page));
});

Test("every corner sits on one radius scale: 22 surfaces, 14 groups, 12 controls, full pills for small parts, and every square thing (faces, badges, icon buttons) a circle; the auth pages are pills (40 cards, 22 pills, 18 inner)", function () {
  const Found = [];
  Page.replace(/([^{}]*)\{([^}]*)\}/g, function (Whole, Selector, Body) {
    const Hit = /border-radius:\s*([^;]+);/.exec(Body);
    const Wide = /(?:^|[;\s])width:\s*(\d+px)/.exec(Body);
    const High = /(?:^|[;\s])height:\s*(\d+px)/.exec(Body);
    if (Hit) Found.push({ Selector: Selector.trim(), Value: Hit[1].trim(), Square: Boolean(Wide && High && Wide[1] === High[1]) });
    return Whole;
  });
  Assert.ok(Found.length > 30);
  for (const Each of Found) {
    const Pill = /^\.Account /.test(Each.Selector);
    Assert.ok(["0", "999px", "22px", "14px", "12px", "10px", "50%"].concat(Pill ? ["40px", "18px"] : []).concat(/Pane/.test(Each.Selector) ? ["40px"] : []).includes(Each.Value), Each.Selector + " " + Each.Value);
    if (Each.Square) Assert.equal(Each.Value, "50%", Each.Selector);
  }
  Assert.ok(/\.Face \{[^}]*border-radius: 50%/.test(Page));
  Assert.ok(/\.Square \{ border-radius: 50%; \}/.test(Page));
  for (const Name of ["Chip2", "Emoji", "Pill", "Tag2", "Item2", "Flag"]) Assert.ok(new RegExp("\\." + Name + " \\{[^}]*border-radius: 999px").test(Page), Name);
});

Test("messages are pills fitted to their text, and the last of a run has a rounded speech tail in its own colour", function () {
  const Source = require("node:fs").readFileSync(require("node:path").join(__dirname, "../Zero/Messages.js"), "utf8");
  Assert.ok(/\.Bub \{[^}]*min-height: 36px; padding: 8px 16px; border-radius: 22px/.test(Page));
  Assert.ok(/\.Msg \{[^}]*align-items: flex-start/.test(Page));
  Assert.ok(/\.Bub\.Last::after \{[^}]*z-index: -1; background: inherit; clip-path: path\(/.test(Page));
  Assert.ok(/\.Own \.Bub\.Last::after \{[^}]*transform: scaleX\(-1\)/.test(Page));
  Assert.ok(/\.Bub \{[^}]*isolation: isolate/.test(Page));
  Assert.ok(/\(Last \? " Last" : ""\)/.test(Source));
});

Test("the details panel folds in from the right by growing a grid track, never by translating", function () {
  Assert.ok(/\.Split \{[^}]*grid-template-columns: minmax\(0, 1fr\) 0px[^}]*transition: grid-template-columns/.test(Page));
  Assert.ok(/\.Split\.Open \{[^}]*grid-template-columns: minmax\(0, 1fr\) 320px/.test(Page));
  Assert.ok(/\.Who2\.On \.Chev \{ transform: rotate\(180deg\); \}/.test(Page));
  const Source = require("node:fs").readFileSync(require("node:path").join(__dirname, "../Zero/Messages.js"), "utf8");
  Assert.ok(/AriaLabel: "Details"/.test(Source));
  Assert.ok(!/AriaLabel: "Info"/.test(Source));
});

Test("faces are a photo or an emoji on a dark tint, online is REDLINE's ring, and the picker cells have no box", function () {
  for (let Index = 0; Index < 5; Index++) Assert.ok(new RegExp("\\.Hue" + Index + " \\{ background: #").test(Page), "Hue" + Index);
  Assert.ok(/\.Face img \{[^}]*object-fit: cover/.test(Page));
  Assert.ok(/\.Face\.Live2 \{ box-shadow: 0 0 0 2px var\(--Panel\), 0 0 0 4px var\(--Accent\); \}/.test(Page));
  Assert.ok(!/\.Lamp/.test(Page));
  Assert.ok(/\.Glyph \{[^}]*background: none/.test(Page));
});

Test("phones: the sidebar becomes a bottom tab bar, one pane shows at a time with Back, nothing translates, and touch shows message actions", function () {
  const Phone = /@media \(max-width: 760px\) \{([\s\S]*?)\n\}/.exec(Page);
  Assert.ok(Phone);
  Assert.ok(/#Side \{[^}]*top: auto[^}]*env\(safe-area-inset-bottom\)/.test(Phone[1]));
  Assert.ok(/#Side \.Nav \{[^}]*flex-direction: row/.test(Phone[1]));
  Assert.ok(/#Side \.Mark \{ display: none; \}/.test(Phone[1]));
  Assert.ok(/#Side \.Foot \{ position: fixed;[^}]*top: calc\(env\(safe-area-inset-top\)/.test(Phone[1]));
  Assert.ok(/input, textarea, select \{ font-size: 16px; \}/.test(Phone[1]));
  const Narrow = /@media \(max-width: 980px\) \{([\s\S]*?)\n\}/.exec(Page);
  Assert.ok(Narrow);
  Assert.ok(/\.Mail\.Picked > :first-child/.test(Narrow[1]));
  Assert.ok(/\.Mail\.Picked:not\(\.Booth\) > :last-child \{[^}]*visibility: visible/.test(Narrow[1]));
  Assert.ok(/\.Back5 \{ display: grid; \}/.test(Narrow[1]));
  Assert.ok(/\.Back5 \{ display: none; \}/.test(Page));
  Assert.ok(/@media \(hover: none\) \{ \.Acts \{ opacity: 1; \} \}/.test(Page));
  Assert.ok(/viewport-fit=cover/.test(Page));
  Assert.ok(!/translate/.test(Page));
});
