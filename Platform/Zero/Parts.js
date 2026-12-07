const Parts = (function () {
  const H = Dom.Make;
  const Palette = ["👍", "❤️", "😂", "🔥", "🎉", "😮"];

  const Plain = function (Text) {
    const Said = String(Text || "");
    if (!Said) return "Something Failed";
    if (/permission|insufficient|unauthenticated|PERMISSION_DENIED/i.test(Said)) return "You Can't Do That";
    if (/unavailable|offline|network|failed to fetch|deadline/i.test(Said)) return "No Connection. Try Again.";
    if (/firebase|firestore|googleapis|gstatic|unifi|backend|project|emulator|auth\//i.test(Said)) return "Something Failed";
    return Said;
  };

  const Say = function (Ctx, Problem) {
    Ctx.Say(Plain(Problem && (Problem.message || Problem.Code || Problem.code)));
  };

  const Try = async function (Ctx, Work, After) {
    try {
      const Result = await Work();
      if (After) await After(Result);
      return Result;
    } catch (Problem) {
      Say(Ctx, Problem);
      return undefined;
    }
  };

  const Who = function (Ctx, Uid, Plain) {
    const Span = H("span", { Class: "Who", Text: Uid ? Uid.slice(0, 6) : "?" });
    if (!Uid) return Span;
    if (!Ctx.People[Uid]) Ctx.People[Uid] = Ctx.Cloud.Person(Uid).catch(function () { return null; });
    Ctx.People[Uid].then(function (Found) {
      if (Found) Span.textContent = Plain ? Found.Name : Found.Name + " (@" + Found.Handle + ")";
    });
    return Span;
  };

  const Reactions = function (Ctx, Path, Data, Refresh) {
    const Row = H("span", { Class: "Reactions" });
    const Seen = Data.Reactions || {};
    Object.keys(Seen).forEach(function (Key) {
      if (!Seen[Key].length) return;
      const Mine = Seen[Key].indexOf(Ctx.Me) !== -1;
      Row.appendChild(H("button", { Class: Mine ? "Mine" : "", Text: Key + " " + Seen[Key].length, Click: function () { Try(Ctx, function () { return Ctx.Cloud.React(Path, Key); }, Refresh); } }));
    });
    Palette.forEach(function (Emoji) {
      if (Seen[Emoji] && Seen[Emoji].length) return;
      Row.appendChild(H("button", { Class: "Add", Text: Emoji, Click: function () { Try(Ctx, function () { return Ctx.Cloud.React(Path, Emoji); }, Refresh); } }));
    });
    return Row;
  };

  const Files = function (Ctx, Ids) {
    const Row = H("span", { Class: "Files" });
    (Ids || []).forEach(function (Id) {
      const Button = H("button", { Text: "file " + Id.slice(0, 6) });
      Ctx.Cloud.Meta(Id).then(function (Meta) { Button.textContent = Meta ? Meta.Name + " (" + Meta.Size + " B)" : "file unavailable"; });
      Button.addEventListener("click", function () {
        Try(Ctx, async function () {
          const Got = await Ctx.Cloud.Download(Id);
          if (!Got) throw new Error("File unavailable");
          const Url = URL.createObjectURL(new Blob([Got.Bytes], { type: Got.Type }));
          const Link = H("a", { Href: Url, Download: Got.Name });
          document.body.appendChild(Link);
          Link.click();
          document.body.removeChild(Link);
          setTimeout(function () { URL.revokeObjectURL(Url); }, 60000);
        });
      });
      Row.appendChild(Button);
    });
    return Row;
  };

  const Attach = function (Ctx, Scope) {
    const Input = H("input", { Type: "file", Multiple: true });
    const Take = async function () {
      const Ids = [];
      const Chosen = Array.from(Input.files || []);
      for (const File of Chosen) {
        const Bytes = new Uint8Array(await File.arrayBuffer());
        if (/^image\//.test(File.type || "") || Guard.Sniff(Bytes)) {
          const Hash = typeof createImageBitmap === "function" ? await Guard.Fingerprint(new Blob([Bytes])).catch(function () { return null; }) : null;
          await Ctx.Cloud.Screen(Bytes, Hash);
        }
        Ids.push(await Ctx.Cloud.Upload(File.name, File.type || "application/octet-stream", Bytes, Scope));
      }
      return Ids;
    };
    const Clear = function () {
      try {
        Input.value = "";
      } catch (Problem) {}
    };
    return { Element: Input, Take: Take, Clear: Clear };
  };

  const Feed = function (Ctx, Place, Options) {
    const Settings = Options || {};
    const Stops = [];
    const Open = new Set();
    let Replying = null;
    let Editing = null;
    let Rows = [];
    const List = H("div", { Class: "List" });
    const Note = H("div", { Class: "Replying" });
    const Box = H("textarea", { Placeholder: Settings.Hint || "Message", MaxLength: Place.Limit });
    const File = Attach(Ctx, Settings.Scope || "Public");
    const Root = H("div", { Class: "Feed" }, List);

    const Stop = function () {
      Stops.splice(0).forEach(function (Work) { Work(); });
    };

    const Draw = function () {
      Stops.splice(0).forEach(function (Work) { Work(); });
      Dom.Clear(List);
      Rows.slice().reverse().forEach(function (Row) {
        const Data = Row.Data;
        const Path = Place.Messages + "/" + Row.Id;
        const Item = H("div", { Class: "Item" });
        Item.appendChild(H("div", { Class: "Head" }, Who(Ctx, Data.Author), " ", Dom.Time(Data.At), Data.Edited ? " (edited)" : ""));
        if (Data.Reply) {
          const Target = Rows.find(function (Other) { return Other.Id === Data.Reply; });
          Item.appendChild(H("div", { Class: "Quote", Text: "↪ " + (Target ? (Target.Data.Deleted ? "(deleted)" : Dom.Short(Target.Data.Text, 60)) : "earlier message") }));
        }
        if (Data.Deleted) {
          Item.appendChild(H("div", { Class: "Gone", Text: "(deleted)" }));
        } else {
          if (Editing === Row.Id) {
            const Field = H("textarea", { Value: Data.Text, MaxLength: Place.Limit });
            Item.appendChild(Field);
            Item.appendChild(H("button", { Text: "Save", Click: function () { Try(Ctx, function () { return Ctx.Cloud.Edit(Path, Field.value, Place.Limit); }, function () { Editing = null; return Refresh(); }); } }));
            Item.appendChild(H("button", { Text: "Cancel", Click: function () { Editing = null; Draw(); } }));
          } else {
            Item.appendChild(H("div", { Class: "Text", Text: Data.Text }));
          }
          Item.appendChild(Files(Ctx, Data.Files));
          Item.appendChild(Reactions(Ctx, Path, Data, Refresh));
          Item.appendChild(H("button", { Text: "Reply", Click: function () { Replying = Row.Id; Note.textContent = "Replying to " + Dom.Short(Data.Text, 40); Box.focus && Box.focus(); } }));
          if (Data.Author === Ctx.Me) {
            Item.appendChild(H("button", { Text: "Edit", Click: function () { Editing = Row.Id; Draw(); } }));
          }
          if (Data.Author === Ctx.Me || Settings.Moderate) {
            Item.appendChild(H("button", { Text: "Delete", Click: function () { Try(Ctx, function () { return Ctx.Cloud.Erase(Path); }, Refresh); } }));
          }
          if (Settings.Comments) {
            Item.appendChild(H("button", { Text: Open.has(Row.Id) ? "Hide comments" : "Comments", Click: function () { if (Open.has(Row.Id)) Open.delete(Row.Id); else Open.add(Row.Id); Draw(); } }));
            if (Open.has(Row.Id)) {
              const Inner = Feed(Ctx, Ctx.Cloud.Places.Comments(Path), { Scope: Settings.Scope, Hint: "Comment" });
              Stops.push(Inner.Stop);
              Item.appendChild(Inner.Element);
            }
          }
        }
        List.appendChild(Item);
      });
    };

    const Refresh = function () {
      return Ctx.Cloud.Messages(Place).then(function (Found) { Rows = Found; Draw(); });
    };

    const Send = function () {
      return Try(Ctx, async function () {
        const Ids = await File.Take();
        await Ctx.Cloud.Send(Place, Box.value, { Files: Ids, Reply: Replying });
      }, function () {
        Box.value = "";
        Replying = null;
        Note.textContent = "";
        File.Clear();
        return Refresh();
      });
    };

    Root.appendChild(Note);
    Root.appendChild(Box);
    Root.appendChild(File.Element);
    Root.appendChild(H("button", { Text: "Send", Click: Send }));
    const Unwatch = Ctx.Cloud.Listen(Place, 50, function (Found) { Rows = Found; Draw(); }, function (Problem) { Say(Ctx, Problem); });
    return { Element: Root, Stop: function () { Stop(); if (Unwatch) Unwatch(); }, Refresh: Refresh, Send: Send, Box: Box };
  };

  const Section = function (Title) {
    const Root = H("section", { Class: "Section" });
    if (Title) Root.appendChild(H("h2", { Text: Title }));
    for (let Index = 1; Index < arguments.length; Index++) {
      if (arguments[Index]) Root.appendChild(arguments[Index]);
    }
    return Root;
  };

  const Field = function (Label, Props) {
    const Given = Object.assign({}, Props);
    const Tag = Given.Tag || "input";
    const Bare = Given.Bare;
    delete Given.Tag;
    delete Given.Bare;
    if (Bare) {
      Given.Placeholder = Label;
      Given.AriaLabel = Label;
      const Alone = H(Tag, Given);
      return { Element: H("label", { Class: "Field" }, Alone), Input: Alone };
    }
    const Input = H(Tag, Given);
    return { Element: H("label", { Class: "Field" }, H("span", { Class: "Cap", Text: Label }), Input), Input: Input };
  };

  const Hue = function (Text) {
    let Sum = 0;
    String(Text || "").split("").forEach(function (Letter) { Sum += Letter.charCodeAt(0); });
    return Sum % 5;
  };

  const Initials = function (Name) {
    return String(Name || "?").trim().split(/\s+/).slice(0, 2).map(function (Word) { return Word.charAt(0).toUpperCase(); }).join("");
  };

  const Glyphs = ["😀", "😎", "🤠", "🥳", "😺", "🐶", "🦊", "🐼", "🐸", "🐙", "🦄", "🐝", "🌵", "🍄", "🌈", "🔥", "⚡", "🌙", "⭐", "🍕", "🍩", "🍓", "🥑", "🎧", "🎮", "🎨", "🚀", "🛹", "🏀", "🎸", "👾", "🤖", "👻", "💎", "🌊", "🍀"];

  const Glyph = function (Seed, Chosen) {
    if (Chosen) return Chosen;
    let Sum = 0;
    String(Seed || "").split("").forEach(function (Letter, Index) { Sum += Letter.charCodeAt(0) * (Index + 1); });
    return Glyphs[Sum % Glyphs.length];
  };

  const Snaps = {};

  const Photo = function (Value) {
    return typeof Value === "string" && /^[A-Za-z0-9]{20}$/.test(Value);
  };

  const Snap = function (Ctx, Id) {
    if (!Snaps[Id]) {
      Snaps[Id] = Ctx.Cloud.Download(Id).then(function (Got) {
        if (!Got || typeof URL === "undefined" || !URL.createObjectURL) return null;
        return URL.createObjectURL(new Blob([Got.Bytes], { type: Got.Type }));
      }).catch(function () { return null; });
    }
    return Snaps[Id];
  };

  const Paint = function (Ctx, Span, Seed, Avatar) {
    if (!Photo(Avatar)) {
      Span.textContent = Glyph(Seed, Avatar);
      return;
    }
    Snap(Ctx, Avatar).then(function (Url) {
      if (!Url) return;
      Dom.Fill(Span, H("img", { Src: Url, Alt: "" }));
      Span.className = Span.className.replace(" Shot2", "") + " Shot2";
    });
  };

  const Face = function (Ctx, Uid, Big) {
    const Span = H("span", { Class: "Face Hue" + Hue(Uid) + (Big ? " Big" : ""), Text: Glyph(Uid) });
    if (!Uid) return Span;
    if (!Ctx.People[Uid]) Ctx.People[Uid] = Ctx.Cloud.Person(Uid).catch(function () { return null; });
    Ctx.People[Uid].then(function (Found) { if (Found) Paint(Ctx, Span, Uid, Found.Avatar); });
    return Span;
  };

  const Room = function (Ctx, Id, Data) {
    const Uid = Data.Kind === "Direct" ? Data.Members.find(function (Each) { return Each !== Ctx.Me; }) : null;
    if (Uid) return Face(Ctx, Uid);
    const Span = H("span", { Class: "Face Hue" + Hue(Id), Text: Glyph(Id, Photo(Data.Emoji) ? null : Data.Emoji) });
    Paint(Ctx, Span, Id, Data.Emoji);
    return Span;
  };

  const Chooser = function (Current, Choose) {
    const Grid = H("div", { Class: "Inner Glyphs" });
    const Fold = H("div", { Class: "Fold Shut" }, Grid);
    const Draw = function (Now) {
      Dom.Fill(Grid, Glyphs.map(function (Each) {
        return H("button", { Class: "Glyph" + (Each === Now ? " On" : ""), Type: "button", Text: Each, AriaLabel: "Emoji " + Each, Click: function () { Draw(Each); Choose(Each); } });
      }));
    };
    Draw(Current);
    return { Element: Fold, Toggle: function () { Fold.className = Fold.className === "Fold Shut" ? "Fold" : "Fold Shut"; return Fold.className === "Fold"; }, Draw: Draw };
  };

  const Glide = function (Body, Speed) {
    const Aim = { To: 0, On: false, Speed: Speed || 0.45 };
    const Step = function () {
      const Gap = Aim.To - Body.scrollTop;
      if (Math.abs(Gap) < 0.5) {
        Body.scrollTop = Aim.To;
        Aim.On = false;
        return;
      }
      Body.scrollTop = Body.scrollTop + Gap * 0.14;
      requestAnimationFrame(Step);
    };
    Body.addEventListener("wheel", function (Event) {
      if (typeof requestAnimationFrame === "undefined") return;
      if (Event.preventDefault) Event.preventDefault();
      const Most = Math.max(0, Body.scrollHeight - Body.clientHeight);
      const Base = Aim.On ? Aim.To : Body.scrollTop;
      Aim.To = Math.min(Most, Math.max(0, Base + (Event.deltaY || 0) * Aim.Speed));
      if (!Aim.On) {
        Aim.On = true;
        requestAnimationFrame(Step);
      }
    });
  };

  return { Plain: Plain, Glide: Glide, Hue: Hue, Initials: Initials, Glyphs: Glyphs, Glyph: Glyph, Photo: Photo, Paint: Paint, Snap: Snap, Face: Face, Room: Room, Chooser: Chooser, Say: Say, Try: Try, Who: Who, Reactions: Reactions, Files: Files, Attach: Attach, Feed: Feed, Section: Section, Field: Field };
})();

if (typeof module !== "undefined") module.exports = Parts;
